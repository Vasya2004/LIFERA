import Foundation

/// Объединяет пересекающиеся интервалы HealthKit, чтобы разные источники сна
/// не удваивали продолжительность, а неразмеченные стадии не терялись.
enum SleepIntervalAggregator {
    static func hours(_ intervals: [DateInterval]) -> Double {
        let valid = intervals
            .filter { $0.duration > 0 }
            .sorted { $0.start < $1.start }
        guard var current = valid.first else { return 0 }

        var seconds = 0.0
        for interval in valid.dropFirst() {
            if interval.start <= current.end {
                if interval.end > current.end {
                    current = DateInterval(start: current.start, end: interval.end)
                }
            } else {
                seconds += current.duration
                current = interval
            }
        }
        seconds += current.duration
        return seconds / 3600
    }
}
