import NuToriCore
import Testing

@Suite("入力欄の例")
struct ComposerExampleTests {
    @Suite("今日まだ食事を記録していないとき")
    struct NoMealToday {
        @Test("食べたものを書く例を出すこと")
        func showsEatenMeal() throws {
            #expect(
                try ComposerExampleTests.example(
                    eatenAt: ["2026-11-01T19:00:00+09:00"], now: "08:00") == .eatenMeal)
        }
    }

    @Suite("朝食を記録して、昼の時間が終わる前のとき")
    struct AfterBreakfast {
        @Test("昼食を聞く例を出すこと")
        func asksAboutLunch() throws {
            #expect(
                try ComposerExampleTests.example(
                    eatenAt: ["2026-11-02T10:29:00+09:00"], now: "14:59") == .lunchIdea)
        }
    }

    @Suite("朝食だけを記録して、昼の時間が終わったとき")
    struct AfterBreakfastInTheAfternoon {
        @Test("夕食を聞く例を出すこと")
        func asksAboutDinner() throws {
            #expect(
                try ComposerExampleTests.example(
                    eatenAt: ["2026-11-02T10:29:00+09:00"], now: "15:00") == .dinnerIdea)
        }
    }

    @Suite("昼の時間に入ってから食事を記録したとき")
    struct AfterLunch {
        @Test("夕食を聞く例を出すこと")
        func asksAboutDinner() throws {
            #expect(
                try ComposerExampleTests.example(
                    eatenAt: ["2026-11-02T10:30:00+09:00"], now: "10:40") == .dinnerIdea)
        }
    }

    @Suite("夜の時間に入る前の食事を記録したとき")
    struct BeforeDinner {
        @Test("夕食を聞く例を出すこと")
        func asksAboutDinner() throws {
            #expect(
                try ComposerExampleTests.example(
                    eatenAt: ["2026-11-02T16:59:00+09:00"], now: "17:10") == .dinnerIdea)
        }
    }

    @Suite("夕食を記録したあとに、朝食をさかのぼって記録したとき")
    struct AfterDinner {
        @Test("その日がどうだったかを聞く例を出すこと")
        func asksAboutTheDay() throws {
            #expect(
                try ComposerExampleTests.example(
                    eatenAt: ["2026-11-02T17:00:00+09:00", "2026-11-02T08:00:00+09:00"],
                    now: "21:00") == .dayReview)
        }
    }

    fileprivate static func example(eatenAt: [String], now: String) throws -> ComposerExample {
        try TimelineSnapshot.fixture(
            meals: eatenAt.map { try .fixture(eatenAt: $0, status: nil) },
            now: "2026-11-02T\(now):00+09:00"
        ).composerExample
    }
}
