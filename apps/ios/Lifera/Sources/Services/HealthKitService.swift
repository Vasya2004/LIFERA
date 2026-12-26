import Foundation
#if os(iOS)
import HealthKit
#endif

struct ImportedHealthValue: Sendable {
    let day: String
    let metric: String
    let value: Double
    let unit: String
}

struct ImportedWorkout: Sendable {
    let externalID: String
    let performedOn: String
    let kind: String
    let title: String?
    let durationMin: Double
    let distanceKm: Double?
    let kcal: Double?
}

actor HealthKitService {
    static let shared = HealthKitService()
#if os(iOS)
    private let store = HKHealthStore()
#endif

    var isAvailable: Bool {
#if os(iOS)
        HKHealthStore.isHealthDataAvailable()
#else
        false
#endif
    }

    func requestAuthorization() async throws {
#if os(iOS)
        guard isAvailable else { return }
        let identifiers: [HKQuantityTypeIdentifier] = [
            .stepCount, .activeEnergyBurned, .restingHeartRate,
            .heartRateVariabilitySDNN, .bodyMass, .bodyFatPercentage,
        ]
        var types = Set<HKObjectType>(identifiers.compactMap(HKObjectType.quantityType(forIdentifier:)))
        if let sleep = HKObjectType.categoryType(forIdentifier: .sleepAnalysis) { types.insert(sleep) }
        types.insert(HKObjectType.workoutType())
        try await store.requestAuthorization(toShare: [], read: types)
        for type in types {
            try? await store.enableBackgroundDelivery(for: type, frequency: .hourly)
        }
#endif
    }

    func readDailyValues(days: Int = 90) async throws -> [ImportedHealthValue] {
#if os(iOS)
        guard isAvailable else { return [] }
        let calendar = Calendar.current
        let end = Date()
        let start = calendar.date(byAdding: .day, value: -days, to: calendar.startOfDay(for: end))!
        let definitions: [(HKQuantityTypeIdentifier, String, HKUnit)] = [
            (.stepCount, "steps", .count()),
            (.activeEnergyBurned, "active_kcal", .kilocalorie()),
            (.restingHeartRate, "resting_hr", HKUnit.count().unitDivided(by: .minute())),
            (.heartRateVariabilitySDNN, "hrv", .secondUnit(with: .milli)),
            (.bodyMass, "weight", .gramUnit(with: .kilo)),
            (.bodyFatPercentage, "body_fat", .percent()),
        ]
        var imported: [ImportedHealthValue] = []
        for (identifier, metric, unit) in definitions {
            guard let type = HKQuantityType.quantityType(forIdentifier: identifier) else { continue }
            let values = try await statistics(type: type, unit: unit, start: start, end: end, cumulative: identifier == .stepCount || identifier == .activeEnergyBurned)
            imported += values.map { ImportedHealthValue(day: $0.0, metric: metric, value: $0.1, unit: unit.unitString) }
        }
        imported += try await sleepValues(start: start, end: end)
        return imported
#else
        return []
#endif
    }

    func readWorkouts(days: Int = 90) async throws -> [ImportedWorkout] {
#if os(iOS)
        guard isAvailable else { return [] }
        let start = Calendar.current.date(byAdding: .day, value: -days, to: Calendar.current.startOfDay(for: .now))!
        let samples: [HKWorkout] = try await withCheckedThrowingContinuation { continuation in
            let query = HKSampleQuery(
                sampleType: HKObjectType.workoutType(),
                predicate: HKQuery.predicateForSamples(withStart: start, end: .now),
                limit: HKObjectQueryNoLimit,
                sortDescriptors: [NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: false)]
            ) { _, samples, error in
                if let error { continuation.resume(throwing: error); return }
                continuation.resume(returning: samples as? [HKWorkout] ?? [])
            }
            store.execute(query)
        }
        return samples.compactMap { workout in
            let duration = workout.duration / 60
            guard duration >= 3 else { return nil }
            let details = Self.workoutDetails(workout.workoutActivityType)
            return ImportedWorkout(
                externalID: workout.uuid.uuidString.lowercased(),
                performedOn: Self.dayFormatter.string(from: workout.startDate),
                kind: details.kind,
                title: details.title,
                durationMin: duration,
                distanceKm: workout.totalDistance?.doubleValue(for: .meterUnit(with: .kilo)),
                kcal: workout.totalEnergyBurned?.doubleValue(for: .kilocalorie())
            )
        }
#else
        return []
#endif
    }

#if os(iOS)
    private func statistics(type: HKQuantityType, unit: HKUnit, start: Date, end: Date, cumulative: Bool) async throws -> [(String, Double)] {
        try await withCheckedThrowingContinuation { continuation in
            let anchor = Calendar.current.startOfDay(for: start)
            let query = HKStatisticsCollectionQuery(
                quantityType: type,
                quantitySamplePredicate: HKQuery.predicateForSamples(withStart: start, end: end),
                options: cumulative ? .cumulativeSum : .discreteAverage,
                anchorDate: anchor,
                intervalComponents: DateComponents(day: 1)
            )
            query.initialResultsHandler = { _, result, error in
                if let error { continuation.resume(throwing: error); return }
                var rows: [(String, Double)] = []
                result?.enumerateStatistics(from: start, to: end) { item, _ in
                    let quantity = cumulative ? item.sumQuantity() : item.averageQuantity()
                    guard let quantity else { return }
                    rows.append((Self.dayFormatter.string(from: item.startDate), quantity.doubleValue(for: unit)))
                }
                continuation.resume(returning: rows)
            }
            store.execute(query)
        }
    }

    private func sleepValues(start: Date, end: Date) async throws -> [ImportedHealthValue] {
        guard let type = HKObjectType.categoryType(forIdentifier: .sleepAnalysis) else { return [] }
        let samples: [HKCategorySample] = try await withCheckedThrowingContinuation { continuation in
            let query = HKSampleQuery(
                sampleType: type,
                predicate: HKQuery.predicateForSamples(withStart: start, end: end),
                limit: HKObjectQueryNoLimit,
                sortDescriptors: nil
            ) { _, samples, error in
                if let error { continuation.resume(throwing: error); return }
                continuation.resume(returning: samples as? [HKCategorySample] ?? [])
            }
            store.execute(query)
        }
        let asleepValues = Set([
            HKCategoryValueSleepAnalysis.asleepUnspecified.rawValue,
            HKCategoryValueSleepAnalysis.asleepCore.rawValue,
            HKCategoryValueSleepAnalysis.asleepDeep.rawValue,
            HKCategoryValueSleepAnalysis.asleepREM.rawValue,
        ])
        let grouped = Dictionary(grouping: samples.filter { asleepValues.contains($0.value) }) {
            Self.dayFormatter.string(from: $0.endDate)
        }
        return grouped.map { day, values in
            let hours = values.reduce(0.0) { $0 + $1.endDate.timeIntervalSince($1.startDate) } / 3600
            return ImportedHealthValue(day: day, metric: "sleep_hours", value: hours, unit: "ч")
        }
    }

    private static func workoutDetails(_ type: HKWorkoutActivityType) -> (kind: String, title: String?) {
        switch type {
        case .running: ("run", nil)
        case .walking, .hiking: ("walk", type == .hiking ? "Поход" : nil)
        case .traditionalStrengthTraining, .functionalStrengthTraining: ("strength", nil)
        case .cycling, .handCycling: ("cycling", nil)
        case .swimming: ("swim", nil)
        case .yoga: ("other", "Йога")
        case .highIntensityIntervalTraining: ("other", "Интервальная тренировка")
        case .coreTraining: ("other", "Тренировка кора")
        case .dance: ("other", "Танцы")
        default: ("other", "Тренировка Apple Health")
        }
    }

    private static let dayFormatter: DateFormatter = {
        let value = DateFormatter()
        value.calendar = .current
        value.locale = Locale(identifier: "en_US_POSIX")
        value.dateFormat = "yyyy-MM-dd"
        return value
    }()
#endif
}
