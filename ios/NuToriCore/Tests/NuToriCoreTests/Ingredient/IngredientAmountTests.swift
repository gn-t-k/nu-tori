import NuToriCore
import Testing

@Suite("材料の量の文字の読み取り")
struct IngredientAmountTests {
    @Suite("数のあとに単位が続く文字のとき")
    struct Readable {
        @Test("「1個」を 1 と個に分けること")
        func readsCount() {
            #expect(IngredientAmount(typed: "1個") == IngredientAmount(quantity: 1, unit: "個"))
        }

        @Test("「150 g」の空白を除いて、150 と g に分けること")
        func readsGramsWithSpace() {
            #expect(IngredientAmount(typed: "150 g") == IngredientAmount(quantity: 150, unit: "g"))
        }

        @Test("「0.5枚」を小数のまま読むこと")
        func readsDecimal() {
            #expect(IngredientAmount(typed: "0.5枚") == IngredientAmount(quantity: 0.5, unit: "枚"))
        }

        @Test("「0,5枚」の「,」を小数点として読むこと")
        func readsDecimalComma() {
            #expect(IngredientAmount(typed: "0,5枚") == IngredientAmount(quantity: 0.5, unit: "枚"))
        }

        @Test("「1,200ml」の「,」を桁の区切りとして読むこと")
        func readsGroupedThousands() {
            #expect(
                IngredientAmount(typed: "1,200ml") == IngredientAmount(quantity: 1200, unit: "ml"))
        }

        @Test("全角の「１個」と「１５０ ｇ」を、半角と同じに読むこと")
        func readsFullWidth() {
            #expect(IngredientAmount(typed: "１個") == IngredientAmount(quantity: 1, unit: "個"))
            #expect(
                IngredientAmount(typed: "　１５０　ｇ ")
                    == IngredientAmount(quantity: 150, unit: "g"))
        }
    }

    @Suite("数と単位に分けられない文字のとき")
    struct Unreadable {
        @Test("単位の無い「150」を読まないこと")
        func rejectsNumberOnly() {
            #expect(IngredientAmount(typed: "150") == nil)
        }

        @Test("数の無い「ひとつかみ」と、数が後ろの「大さじ1」を読まないこと")
        func rejectsWordsFirst() {
            #expect(IngredientAmount(typed: "ひとつかみ") == nil)
            #expect(IngredientAmount(typed: "大さじ1") == nil)
        }

        @Test("頭の数だけでは量が違う「1個半」「2〜3枚」「1/2個」を読まないこと")
        func rejectsAmountsBeyondLeadingNumber() {
            #expect(IngredientAmount(typed: "1個半") == nil)
            #expect(IngredientAmount(typed: "2〜3枚") == nil)
            #expect(IngredientAmount(typed: "1/2個") == nil)
        }

        @Test("材料の量の範囲の外の「0個」を読まないこと")
        func rejectsZero() {
            #expect(IngredientAmount(typed: "0個") == nil)
        }

        @Test("材料の単位の上限を超える長さの単位を読まないこと")
        func rejectsLongUnit() {
            #expect(IngredientAmount(typed: "1" + String(repeating: "個", count: 101)) == nil)
        }
    }
}
