import Foundation
import NuToriCore
import Testing

@Suite("ウィジェットのボタンから始める記録")
struct QuickStartTests {
    @Test("撮るボタンの URL から、撮る記録を読み戻せること")
    func camera() {
        #expect(QuickStart(url: QuickStart.camera.url) == .camera)
    }

    @Test("体重ボタンの URL から、体重の記録を読み戻せること")
    func weightEntry() {
        #expect(QuickStart(url: QuickStart.weightEntry.url) == .weightEntry)
    }

    @Test("食事を書く URL から、食事を書く記録を読み戻せること")
    func mealWriting() {
        #expect(QuickStart(url: QuickStart.mealWriting.url) == .mealWriting)
    }

    @Test("ほかの URL は読まないこと")
    func ignoresOtherURLs() throws {
        #expect(QuickStart(url: try #require(URL(string: "https://nu-tori.app/camera"))) == nil)
        #expect(QuickStart(url: try #require(URL(string: "nu-tori://unknown"))) == nil)
    }
}
