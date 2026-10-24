import Foundation
import XCTest
@testable import LiferaApp

final class SleepIntervalAggregatorTests: XCTestCase {
    private let origin = Date(timeIntervalSince1970: 0)

    private func interval(_ startHour: Double, _ endHour: Double) -> DateInterval {
        DateInterval(
            start: origin.addingTimeInterval(startHour * 3600),
            end: origin.addingTimeInterval(endHour * 3600)
        )
    }

    func testIncludesUnspecifiedGapsAroundStagedSleep() {
        let intervals = [
            interval(0, 0.5),       // unspecified before staged sleep
            interval(0.5, 3),       // core
            interval(3, 4),         // deep
            interval(4, 7.5),       // core / REM
            interval(7.5, 8),       // unspecified after staged sleep
        ]

        XCTAssertEqual(SleepIntervalAggregator.hours(intervals), 8, accuracy: 0.001)
    }

    func testOverlappingSourcesAreNotCountedTwice() {
        let intervals = [
            interval(0, 8),         // broad asleep sample from one source
            interval(0.5, 3),       // staged samples from another source
            interval(3, 6),
            interval(6, 7.5),
        ]

        XCTAssertEqual(SleepIntervalAggregator.hours(intervals), 8, accuracy: 0.001)
    }

    func testSeparateSleepIntervalsAreAdded() {
        XCTAssertEqual(
            SleepIntervalAggregator.hours([interval(0, 7.5), interval(14, 14.5)]),
            8,
            accuracy: 0.001
        )
    }

    func testReconstructsShortUnclassifiedGapsInsideNightSession() {
        let asleep = [
            interval(0, 2),
            interval(2.2, 5),
            interval(5.5, 8),
        ]

        XCTAssertEqual(
            SleepIntervalAggregator.sleepHours(asleep: asleep, awake: []),
            8,
            accuracy: 0.001
        )
    }

    func testSubtractsExplicitAwakeTimeFromSession() {
        let asleep = [interval(0, 3), interval(3.25, 8)]
        let awake = [interval(3, 3.25)]

        XCTAssertEqual(
            SleepIntervalAggregator.sleepHours(asleep: asleep, awake: awake),
            7.75,
            accuracy: 0.001
        )
    }

    func testDoesNotFillLongGapBetweenNightAndNap() {
        let asleep = [interval(0, 7.5), interval(12, 12.5)]

        XCTAssertEqual(
            SleepIntervalAggregator.sleepHours(asleep: asleep, awake: []),
            8,
            accuracy: 0.001
        )
    }
}
