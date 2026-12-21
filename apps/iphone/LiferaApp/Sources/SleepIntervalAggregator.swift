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

    /// HealthKit stages may contain short unclassified gaps even though Apple
    /// Health treats the night as one continuous sleep session. Reconstruct
    /// each session from its first to last asleep sample and subtract explicit
    /// awake time. Long gaps remain separate sessions (for example a nap).
    static func sleepHours(
        asleep: [DateInterval],
        awake: [DateInterval],
        maximumSessionGap: TimeInterval = 90 * 60
    ) -> Double {
        let valid = asleep
            .filter { $0.duration > 0 }
            .sorted { $0.start < $1.start }
        guard var session = valid.first else { return 0 }

        var sessions: [DateInterval] = []
        for interval in valid.dropFirst() {
            if interval.start.timeIntervalSince(session.end) <= maximumSessionGap {
                if interval.end > session.end {
                    session = DateInterval(start: session.start, end: interval.end)
                }
            } else {
                sessions.append(session)
                session = interval
            }
        }
        sessions.append(session)

        let seconds = sessions.reduce(0.0) { total, session in
            let awakeInsideSession = awake.compactMap { interval -> DateInterval? in
                let start = max(interval.start, session.start)
                let end = min(interval.end, session.end)
                return end > start ? DateInterval(start: start, end: end) : nil
            }
            let awakeSeconds = hours(awakeInsideSession) * 3600
            return total + max(0, session.duration - awakeSeconds)
        }
        return seconds / 3600
    }
}
