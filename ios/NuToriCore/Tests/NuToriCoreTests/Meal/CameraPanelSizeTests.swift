import NuToriCore
import Testing

@Suite("カメラのパネルの高さ")
struct CameraPanelSizeTests {
    static let area = 700.0
    static let collapsed = CameraPanelSize.collapsedHeight(inArea: area)

    @Suite("開いたとき")
    struct Opened {
        var size = CameraPanelSize()

        @Test("指に合わせて伸び、画面の高さは超えないこと")
        func followsFinger() {
            #expect(size.height(inArea: area, draggedUp: 100) == collapsed + 100)
            #expect(size.height(inArea: area, draggedUp: 9_999) == area)
        }

        @Test("下に引いても、低いときの高さより縮まないこと")
        func keepsCollapsedHeight() {
            #expect(size.height(inArea: area, draggedUp: -100) == collapsed)
        }

        @Test("上に払うと広がること")
        mutating func expandsOnFlick() {
            size.dragEnded(predictedUp: 400, inArea: area)
            #expect(size.height(inArea: area, draggedUp: 0) == area)
        }

        @Test("少しだけ引いて離すと、元の高さに戻ること")
        mutating func returnsAfterSmallDrag() {
            size.dragEnded(predictedUp: 60, inArea: area)
            #expect(!size.isExpanded)
        }
    }

    @Suite("広げたとき")
    struct Expanded {
        var size: CameraPanelSize

        init() {
            size = CameraPanelSize()
            size.expand()
        }

        @Test("下に払うと戻ること")
        mutating func collapsesOnFlick() {
            size.dragEnded(predictedUp: -400, inArea: area)
            #expect(size.height(inArea: area, draggedUp: 0) == collapsed)
        }
    }
}
