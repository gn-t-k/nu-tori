import NuToriCore
import Synchronization
import Testing

@Suite("いつもの料理の絞り方")
struct UsualDishFilterTests {
    private static func shown(
        _ names: [String], typed: String, reading: @escaping @Sendable (String) -> String?
    ) throws -> [String] {
        UsualDishFilter(reading: reading).shown(try UsualDishCandidate.named(names), typed: typed)
            .map(\.dish.name)
    }

    @Suite("カタカナとひらがなの名前があるとき")
    struct KanaNames {
        let names = ["プロテイン", "かぼちゃサラダ", "カレーライス", "ヴィシソワーズ"]

        private func shown(typed: String) throws -> [String] {
            try UsualDishFilterTests.shown(names, typed: typed, reading: { _ in nil })
        }

        @Test("ひらがなで打っても、カタカナの名前に当たること")
        func matchesKatakanaByHiragana() throws {
            #expect(try shown(typed: "ぷろ") == ["プロテイン"])
            #expect(try shown(typed: "かれー") == ["カレーライス"])
            #expect(try shown(typed: "ゔぃし") == ["ヴィシソワーズ"])
        }

        @Test("カタカナで打っても、ひらがなの名前に当たること")
        func matchesHiraganaByKatakana() throws {
            #expect(try shown(typed: "カボチャ") == ["かぼちゃサラダ"])
            #expect(try shown(typed: "ｶﾎﾞﾁｬ") == ["かぼちゃサラダ"])
        }
    }

    @Suite("漢字の名前の読みを作れるとき")
    struct ReadableNames {
        private func shown(typed: String) throws -> [String] {
            try UsualDishFilterTests.shown(["鮭のおにぎり", "酒粕の味噌汁", "焼き魚"], typed: typed) { name in
                switch name {
                case "鮭のおにぎり": "さけのおにぎり"
                case "酒粕の味噌汁": "さけかすのみそしる"
                // swiftlint:disable:next no_default_in_switch - 名前は文字列のため
                default: nil
                }
            }
        }

        @Test("読みを打っても当たること")
        func matchesByReading() throws {
            #expect(try shown(typed: "さけ") == ["鮭のおにぎり", "酒粕の味噌汁"])
            #expect(try shown(typed: "サケノ") == ["鮭のおにぎり"])
        }

        @Test("漢字を打っても当たること")
        func matchesByName() throws {
            #expect(try shown(typed: "鮭") == ["鮭のおにぎり"])
        }

        @Test("読みを作れない名前は、名前だけで比べること")
        func fallsBackToName() throws {
            #expect(try shown(typed: "やきざかな").isEmpty)
            #expect(try shown(typed: "焼き") == ["焼き魚"])
        }
    }

    @Suite("続けて打つとき")
    struct TypingOn {
        @Test("読みを、料理の名前ごとに1回だけ作ること")
        func readsOnce() throws {
            let readNames = Mutex<[String]>([])
            let filter = UsualDishFilter { name in
                readNames.withLock { $0.append(name) }
                return nil
            }
            let candidates = try UsualDishCandidate.named(["鮭のおにぎり", "焼き魚"])
            for typed in ["さ", "さけ", "さけの"] {
                _ = filter.shown(candidates, typed: typed)
            }

            #expect(readNames.withLock { $0 } == ["鮭のおにぎり", "焼き魚"])
        }
    }
}
