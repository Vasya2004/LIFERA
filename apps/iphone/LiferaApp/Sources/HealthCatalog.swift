import HealthKit

/// Что именно считать из Apple Здоровья. Ключи совпадают с apps/web/src/lib/apple-health.ts.
enum Stat {
    case sum, average, min, max, last
}

struct Output {
    let key: String
    let stat: Stat
    /// Множитель к значению в единице `unit` (например, метры в километры).
    let factor: Double
    let unitLabel: String
}

struct QuantitySpec {
    let identifier: String
    let unit: HKUnit
    let outputs: [Output]

    var quantityType: HKQuantityType? {
        HKQuantityType.quantityType(forIdentifier: HKQuantityTypeIdentifier(rawValue: "HKQuantityTypeIdentifier" + identifier))
    }
}

private func one(_ id: String, _ unit: HKUnit, _ key: String, _ stat: Stat, _ label: String, factor: Double = 1) -> QuantitySpec {
    QuantitySpec(identifier: id, unit: unit, outputs: [Output(key: key, stat: stat, factor: factor, unitLabel: label)])
}

enum HealthCatalog {
    private static let perMinute = HKUnit.count().unitDivided(by: .minute())
    private static let minutes = HKUnit.minute()
    private static let kcal = HKUnit.kilocalorie()
    private static let milliGram = HKUnit.gramUnit(with: .milli)

    static let quantities: [QuantitySpec] = [
        // Активность
        one("StepCount", .count(), "steps", .sum, "шт"),
        one("DistanceWalkingRunning", .meter(), "distance_km", .sum, "км", factor: 0.001),
        one("DistanceCycling", .meter(), "cycling_km", .sum, "км", factor: 0.001),
        one("FlightsClimbed", .count(), "flights", .sum, "шт"),
        one("ActiveEnergyBurned", kcal, "active_kcal", .sum, "ккал"),
        one("BasalEnergyBurned", kcal, "basal_kcal", .sum, "ккал"),
        one("AppleExerciseTime", minutes, "exercise_min", .sum, "мин"),
        one("AppleStandTime", minutes, "stand_min", .sum, "мин"),
        one("TimeInDaylight", minutes, "daylight_min", .sum, "мин"),
        // Сердце
        one("RestingHeartRate", perMinute, "resting_hr", .average, "уд/мин"),
        QuantitySpec(identifier: "HeartRate", unit: perMinute, outputs: [
            Output(key: "hr_avg", stat: .average, factor: 1, unitLabel: "уд/мин"),
            Output(key: "hr_min", stat: .min, factor: 1, unitLabel: "уд/мин"),
            Output(key: "hr_max", stat: .max, factor: 1, unitLabel: "уд/мин"),
        ]),
        one("WalkingHeartRateAverage", perMinute, "walking_hr", .average, "уд/мин"),
        one("HeartRateVariabilitySDNN", .secondUnit(with: .milli), "hrv", .average, "мс"),
        one("HeartRateRecoveryOneMinute", perMinute, "hr_recovery", .average, "уд/мин"),
        one("VO2Max", HKUnit.literUnit(with: .milli).unitDivided(by: HKUnit.gramUnit(with: .kilo).unitMultiplied(by: .minute())), "vo2max", .average, "мл/кг·мин"),
        one("AppleSleepingWristTemperature", .degreeCelsius(), "wrist_temp", .average, "°C"),
        // Тело
        one("BodyMass", .gramUnit(with: .kilo), "weight", .last, "кг"),
        one("BodyFatPercentage", .percent(), "body_fat", .last, "%", factor: 100),
        one("LeanBodyMass", .gramUnit(with: .kilo), "lean_mass", .last, "кг"),
        one("BodyMassIndex", .count(), "bmi", .last, ""),
        one("Height", .meter(), "height", .last, "см", factor: 100),
        // Жизненные показатели
        one("OxygenSaturation", .percent(), "spo2", .average, "%", factor: 100),
        one("RespiratoryRate", perMinute, "resp_rate", .average, "вдохов/мин"),
        one("BodyTemperature", .degreeCelsius(), "body_temp", .average, "°C"),
        one("BloodPressureSystolic", .millimeterOfMercury(), "bp_sys", .average, "мм рт. ст."),
        one("BloodPressureDiastolic", .millimeterOfMercury(), "bp_dia", .average, "мм рт. ст."),
        one("BloodGlucose", milliGram.unitDivided(by: .literUnit(with: .deci)), "glucose", .average, "ммоль/л", factor: 0.0555),
        // Походка
        one("WalkingSpeed", HKUnit.meter().unitDivided(by: .second()), "walking_speed", .average, "км/ч", factor: 3.6),
        one("WalkingStepLength", .meter(), "step_length", .average, "см", factor: 100),
        one("WalkingAsymmetryPercentage", .percent(), "walking_asymmetry", .average, "%", factor: 100),
        one("WalkingDoubleSupportPercentage", .percent(), "double_support", .average, "%", factor: 100),
        one("AppleWalkingSteadiness", .percent(), "walking_steadiness", .average, "%", factor: 100),
        one("SixMinuteWalkTestDistance", .meter(), "six_min_walk", .last, "м"),
        // Питание
        one("DietaryEnergyConsumed", kcal, "dietary_kcal", .sum, "ккал"),
        one("DietaryProtein", .gram(), "protein_g", .sum, "г"),
        one("DietaryFatTotal", .gram(), "fat_g", .sum, "г"),
        one("DietaryCarbohydrates", .gram(), "carbs_g", .sum, "г"),
        one("DietaryWater", .literUnit(with: .milli), "water_ml", .sum, "мл"),
        one("DietaryCaffeine", milliGram, "caffeine_mg", .sum, "мг"),
        // Окружение
        one("HeadphoneAudioExposure", .decibelAWeightedSoundPressureLevel(), "headphone_db", .average, "дБ"),
        one("EnvironmentalAudioExposure", .decibelAWeightedSoundPressureLevel(), "environment_db", .average, "дБ"),
    ]

    /// Всё, что просим разрешить на чтение: показатели, сон, осознанность, тренировки и сопутствующие типы для тренировок.
    static var readTypes: Set<HKObjectType> {
        var types = Set<HKObjectType>()
        for spec in quantities {
            if let type = spec.quantityType { types.insert(type) }
        }
        for name in ["DistanceSwimming", "DistanceWheelchair"] {
            if let type = HKQuantityType.quantityType(forIdentifier: HKQuantityTypeIdentifier(rawValue: "HKQuantityTypeIdentifier" + name)) { types.insert(type) }
        }
        if let sleep = HKObjectType.categoryType(forIdentifier: .sleepAnalysis) { types.insert(sleep) }
        if let mindful = HKObjectType.categoryType(forIdentifier: .mindfulSession) { types.insert(mindful) }
        types.insert(HKObjectType.workoutType())
        return types
    }
}
