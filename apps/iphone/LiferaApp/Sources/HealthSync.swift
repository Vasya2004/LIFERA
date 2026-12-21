import Foundation
import HealthKit

struct MetricValue: Encodable {
    let day: String
    let metric: String
    let value: Double
    let unit: String
}

struct WorkoutValue: Encodable {
    let external_id: String
    let performed_on: String
    let kind: String
    let title: String
    let duration_min: Double
    let distance_km: Double?
    let kcal: Double?
    let avg_hr: Double?
    let max_hr: Double?
}

struct Batch: Encodable {
    var metrics: [MetricValue] = []
    var workouts: [WorkoutValue] = []
}

enum HealthSyncError: LocalizedError {
    case unavailable
    var errorDescription: String? { "На этом устройстве нет Apple Здоровья" }
}

/// Читает Apple Здоровье и отдаёт данные пакетами. Ничего не пишет в Здоровье.
final class HealthSync {
    private let store = HKHealthStore()
    private let calendar = Calendar.current

    private lazy var dayFormatter: DateFormatter = {
        let f = DateFormatter()
        f.calendar = calendar
        f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = calendar.timeZone
        f.dateFormat = "yyyy-MM-dd"
        return f
    }()

    /// `stage` сообщает, что читается сейчас, `deliver` получает готовые пакеты.
    func run(days: Int, stage: @escaping (String) async -> Void, deliver: @escaping (Batch) async -> Void) async throws {
        guard HKHealthStore.isHealthDataAvailable() else { throw HealthSyncError.unavailable }
        await stage("Запрашиваю доступ")
        try await store.requestAuthorization(toShare: [], read: HealthCatalog.readTypes)

        let end = Date()
        let start = calendar.date(byAdding: .day, value: -max(days, 1), to: calendar.startOfDay(for: end)) ?? end.addingTimeInterval(-86_400 * Double(days))

        for spec in HealthCatalog.quantities {
            guard let type = spec.quantityType else { continue }
            await stage(spec.outputs.first?.key ?? spec.identifier)
            do {
                let values = try await dailyValues(spec: spec, type: type, start: start, end: end)
                if !values.isEmpty { await deliver(Batch(metrics: values)) }
            } catch {
                // Нет разрешения или нет данных по одному типу: остальные продолжаем читать
                continue
            }
        }

        await stage("sleep")
        let sleep = (try? await sleepValues(start: start, end: end)) ?? []
        if !sleep.isEmpty { await deliver(Batch(metrics: sleep)) }

        await stage("mindful")
        let mindful = (try? await mindfulValues(start: start, end: end)) ?? []
        if !mindful.isEmpty { await deliver(Batch(metrics: mindful)) }

        await stage("workouts")
        let workouts = (try? await workoutValues(start: start, end: end)) ?? []
        if !workouts.isEmpty { await deliver(Batch(workouts: workouts)) }
    }

    // MARK: - Показатели по дням

    private func dailyValues(spec: QuantitySpec, type: HKQuantityType, start: Date, end: Date) async throws -> [MetricValue] {
        var options: HKStatisticsOptions = []
        for output in spec.outputs {
            switch output.stat {
            case .sum: options.insert(.cumulativeSum)
            case .average: options.insert(.discreteAverage)
            case .min: options.insert(.discreteMin)
            case .max: options.insert(.discreteMax)
            case .last: options.insert(.mostRecent)
            }
        }
        let collection: HKStatisticsCollection = try await withCheckedThrowingContinuation { continuation in
            let query = HKStatisticsCollectionQuery(
                quantityType: type,
                quantitySamplePredicate: HKQuery.predicateForSamples(withStart: start, end: end),
                options: options,
                anchorDate: start,
                intervalComponents: DateComponents(day: 1)
            )
            query.initialResultsHandler = { _, result, error in
                if let result { continuation.resume(returning: result) } else { continuation.resume(throwing: error ?? HealthSyncError.unavailable) }
            }
            store.execute(query)
        }

        var out: [MetricValue] = []
        collection.enumerateStatistics(from: start, to: end) { stats, _ in
            let day = self.dayFormatter.string(from: stats.startDate)
            for output in spec.outputs {
                let quantity: HKQuantity?
                switch output.stat {
                case .sum: quantity = stats.sumQuantity()
                case .average: quantity = stats.averageQuantity()
                case .min: quantity = stats.minimumQuantity()
                case .max: quantity = stats.maximumQuantity()
                case .last: quantity = stats.mostRecentQuantity()
                }
                guard let quantity else { continue }
                let value = quantity.doubleValue(for: spec.unit) * output.factor
                guard value.isFinite else { continue }
                out.append(MetricValue(day: day, metric: output.key, value: value, unit: output.unitLabel))
            }
        }
        return out
    }

    // MARK: - Сон

    private func samples(of type: HKSampleType, start: Date, end: Date) async throws -> [HKSample] {
        try await withCheckedThrowingContinuation { continuation in
            let query = HKSampleQuery(
                sampleType: type,
                predicate: HKQuery.predicateForSamples(withStart: start, end: end),
                limit: HKObjectQueryNoLimit,
                sortDescriptors: [NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: true)]
            ) { _, samples, error in
                if let error { continuation.resume(throwing: error) } else { continuation.resume(returning: samples ?? []) }
            }
            store.execute(query)
        }
    }

    /// Сон относим ко дню пробуждения (по времени окончания).
    /// Общая продолжительность — объединение всех интервалов сна. HealthKit может
    /// одновременно вернуть стадии от Apple Watch и неполные/общие интервалы от
    /// других источников. Простая сумма создаёт дубли, а прежний выбор только
    /// стадий терял участки `asleepUnspecified`.
    private func sleepValues(start: Date, end: Date) async throws -> [MetricValue] {
        guard let type = HKObjectType.categoryType(forIdentifier: .sleepAnalysis) else { return [] }
        let items = try await samples(of: type, start: calendar.date(byAdding: .day, value: -1, to: start) ?? start, end: end)

        struct Day {
            var asleep: [DateInterval] = []
            var core: [DateInterval] = []
            var deep: [DateInterval] = []
            var rem: [DateInterval] = []
            var awake: [DateInterval] = []
            var inBed: [DateInterval] = []
        }
        var days: [String: Day] = [:]
        for case let sample as HKCategorySample in items {
            guard sample.endDate > sample.startDate else { continue }
            let interval = DateInterval(start: sample.startDate, end: sample.endDate)
            let day = dayFormatter.string(from: sample.endDate)
            var entry = days[day] ?? Day()
            switch HKCategoryValueSleepAnalysis(rawValue: sample.value) {
            case .asleepCore:
                entry.core.append(interval)
                entry.asleep.append(interval)
            case .asleepDeep:
                entry.deep.append(interval)
                entry.asleep.append(interval)
            case .asleepREM:
                entry.rem.append(interval)
                entry.asleep.append(interval)
            case .asleepUnspecified:
                entry.asleep.append(interval)
            case .awake: entry.awake.append(interval)
            case .inBed: entry.inBed.append(interval)
            default: break
            }
            days[day] = entry
        }

        let first = dayFormatter.string(from: start)
        var out: [MetricValue] = []
        for (day, d) in days where day >= first {
            let total = SleepIntervalAggregator.sleepHours(asleep: d.asleep, awake: d.awake)
            let deep = SleepIntervalAggregator.hours(d.deep)
            let rem = SleepIntervalAggregator.hours(d.rem)
            let core = SleepIntervalAggregator.hours(d.core)
            let awake = SleepIntervalAggregator.hours(d.awake)
            let inBed = SleepIntervalAggregator.hours(d.inBed)
            if total > 0 { out.append(MetricValue(day: day, metric: "sleep_hours", value: total, unit: "ч")) }
            if deep > 0 { out.append(MetricValue(day: day, metric: "sleep_deep_hours", value: deep, unit: "ч")) }
            if rem > 0 { out.append(MetricValue(day: day, metric: "sleep_rem_hours", value: rem, unit: "ч")) }
            if core > 0 { out.append(MetricValue(day: day, metric: "sleep_core_hours", value: core, unit: "ч")) }
            if awake > 0 { out.append(MetricValue(day: day, metric: "sleep_awake_hours", value: awake, unit: "ч")) }
            if inBed > 0 { out.append(MetricValue(day: day, metric: "sleep_in_bed_hours", value: inBed, unit: "ч")) }
        }
        return out
    }

    private func mindfulValues(start: Date, end: Date) async throws -> [MetricValue] {
        guard let type = HKObjectType.categoryType(forIdentifier: .mindfulSession) else { return [] }
        let items = try await samples(of: type, start: start, end: end)
        var days: [String: Double] = [:]
        for sample in items {
            days[dayFormatter.string(from: sample.startDate), default: 0] += sample.endDate.timeIntervalSince(sample.startDate) / 60
        }
        return days.map { MetricValue(day: $0.key, metric: "mindful_min", value: $0.value, unit: "мин") }
    }

    // MARK: - Тренировки

    private func workoutValues(start: Date, end: Date) async throws -> [WorkoutValue] {
        let items = try await samples(of: HKObjectType.workoutType(), start: start, end: end)
        let heart = HKQuantityType.quantityType(forIdentifier: .heartRate)
        let energy = HKQuantityType.quantityType(forIdentifier: .activeEnergyBurned)
        let distanceTypes = ["DistanceWalkingRunning", "DistanceCycling", "DistanceSwimming", "DistanceWheelchair"].compactMap {
            HKQuantityType.quantityType(forIdentifier: HKQuantityTypeIdentifier(rawValue: "HKQuantityTypeIdentifier" + $0))
        }
        let perMinute = HKUnit.count().unitDivided(by: .minute())

        return items.compactMap { sample in
            guard let workout = sample as? HKWorkout else { return nil }
            let minutes = workout.duration / 60
            guard minutes >= 1 else { return nil }
            var km: Double?
            for type in distanceTypes {
                if let meters = workout.statistics(for: type)?.sumQuantity()?.doubleValue(for: .meter()), meters > 0 {
                    km = meters / 1000
                    break
                }
            }
            let kcal = energy.flatMap { workout.statistics(for: $0)?.sumQuantity()?.doubleValue(for: .kilocalorie()) }
            let heartStats = heart.flatMap { workout.statistics(for: $0) }
            let (kind, title) = Self.describe(workout.workoutActivityType)
            return WorkoutValue(
                external_id: workout.uuid.uuidString.lowercased(),
                performed_on: dayFormatter.string(from: workout.startDate),
                kind: kind,
                title: title,
                duration_min: minutes,
                distance_km: km,
                kcal: kcal,
                avg_hr: heartStats?.averageQuantity()?.doubleValue(for: perMinute),
                max_hr: heartStats?.maximumQuantity()?.doubleValue(for: perMinute)
            )
        }
    }

    /// Вид тренировки для LIFERA (run, walk, strength, cycling, swim, other, …) и подпись.
    private static func describe(_ type: HKWorkoutActivityType) -> (String, String) {
        switch type {
        case .running: return ("run", "Бег")
        case .walking: return ("walk", "Ходьба")
        case .hiking: return ("hiking", "Поход")
        case .cycling: return ("cycling", "Велосипед")
        case .swimming: return ("swim", "Плавание")
        case .traditionalStrengthTraining, .functionalStrengthTraining: return ("strength", "Силовая")
        case .highIntensityIntervalTraining: return ("hiit", "Интервальная")
        case .yoga: return ("yoga", "Йога")
        case .pilates: return ("pilates", "Пилатес")
        case .rowing: return ("rowing", "Гребля")
        case .elliptical: return ("elliptical", "Эллипс")
        case .stairClimbing: return ("stairs", "Лестница")
        case .dance, .socialDance: return ("dance", "Танцы")
        case .coreTraining: return ("core", "Кор")
        case .soccer: return ("soccer", "Футбол")
        case .basketball: return ("basketball", "Баскетбол")
        case .tennis: return ("tennis", "Теннис")
        case .boxing, .kickboxing, .martialArts: return ("martial_arts", "Единоборства")
        case .climbing: return ("climbing", "Скалолазание")
        case .mindAndBody, .flexibility, .cooldown: return ("mobility", "Растяжка")
        default: return ("other", "Тренировка")
        }
    }
}
