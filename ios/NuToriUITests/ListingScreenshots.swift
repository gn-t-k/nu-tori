import XCTest

@MainActor
final class ListingScreenshots: XCTestCase {
    func test_見本の場面の生の画面を撮ること() {
        continueAfterFailure = true
        for scene in ListingScene.allCases {
            XCTContext.runActivity(named: scene.rawValue) { _ in
                let app = scene.launch()
                defer { app.terminate() }
                guard scene.prepare(app) else {
                    XCTFail("\(scene.rawValue) の出るべきものが出ないので、撮らない")
                    return
                }
                let attachment = XCTAttachment(
                    uniformTypeIdentifier: "public.png", name: scene.rawValue,
                    payload: XCUIScreen.main.screenshot().pngRepresentation)
                attachment.lifetime = .keepAlways
                add(attachment)
            }
        }
    }

    /// 状態の表示の時刻はここでは見ない。SpringBoard の読み上げの値は `simctl status_bar` の上書きを映さず、画面に 9:41 と出ていても本物の時刻を返す
    func test_同じ場面を2回開いても_アプリの時計の時刻が見本の時刻のままであること() throws {
        let expected = ClockReading(day: "2026-01-21", sentTime: "9:41")
        var readings: [ClockReading] = []
        for round in 1...2 {
            let app = ListingScene.stepPhoto.launch()
            defer { app.terminate() }
            XCTAssertTrue(ListingScene.stepPhoto.prepare(app), "\(round) 回目の場面が出ない")
            readings.append(try Self.clockReading(in: app))
        }
        XCTAssertEqual(readings, [expected, expected])
    }

    private struct ClockReading: Equatable {
        let day: String
        let sentTime: String
    }

    private static func clockReading(in app: XCUIApplication) throws -> ClockReading {
        let prefix = "day-section-"
        let days = app.otherElements
            .matching(NSPredicate(format: "identifier BEGINSWITH %@", prefix))
            .allElementsBoundByIndex
            .map { String($0.identifier.dropFirst(prefix.count)) }
        let day = try XCTUnwrap(days.max(), "日の区切りが無い")
        let card = app.otherElements[prefix + day].buttons["meal-card"].firstMatch
        XCTAssertTrue(card.exists, "\(day) に食事のカードが無い")
        let value = try XCTUnwrap(card.value as? String)
        let sentTime = try XCTUnwrap(
            value.firstMatch(of: /\d{1,2}:\d{2}/).map { String($0.output) }, "送った時刻が無い: \(value)")
        return ClockReading(day: day, sentTime: sentTime)
    }
}
