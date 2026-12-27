#if canImport(Darwin)
    import NuToriCore
    import Testing

    @Suite("料理の名前の読み")
    struct DishNameReadingTests {
        @Test("漢字を、打つときのひらがなに置き換えること")
        func readsKanji() {
            #expect(DishNameReading.hiragana(of: "鮭のおにぎり") == "さけのおにぎり")
            #expect(DishNameReading.hiragana(of: "豆腐") == "とうふ")
            #expect(DishNameReading.hiragana(of: "牛乳") == "ぎゅうにゅう")
        }

        @Test("漢字の無い語は、そのまま残すこと")
        func keepsOthers() {
            #expect(DishNameReading.hiragana(of: "BCAA ドリンク") == "BCAA ドリンク")
        }
    }
#endif
