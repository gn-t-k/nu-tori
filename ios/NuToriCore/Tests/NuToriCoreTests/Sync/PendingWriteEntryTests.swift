import Foundation
import NuToriAPI
import NuToriCore
import Testing

@Suite("送り待ちの種類の名前と中身")
struct PendingWriteEntryTests {
    @Suite("体重記録の送り待ちを変換するとき")
    struct WeightRecordConversion {
        let write: PendingWeightRecordWrite

        init() throws {
            let original = try WeightRecord.manual(
                72.4, at: "2026-09-24T07:12:00+09:00", in: "Asia/Tokyo")
            let corrected = WeightRecord(
                id: original.id, kilograms: 72.0, instant: original.instant,
                timeZone: original.timeZone, inputSource: .manual, version: 2)
            write = PendingWeightRecordWrite(
                writeId: UUID(), enqueuedAt: SyncEngine.fixtureNow,
                write: .correctWeightRecord(corrected))
        }

        @Test("種類の名前を weight-record にし、直す前の値は中身に持たないこと")
        func hasNoPreviousInContent() throws {
            let entry = try write.entry()

            #expect(entry.kind == .weightRecord)
            #expect(try PendingWeightRecordWrite(entry: entry) == write)
            #expect(!String(decoding: entry.content, as: UTF8.self).contains("previous"))
        }
    }

    @Suite("直す前の値（previous）を持つ、残った送り待ちの中身を読むとき")
    struct LeftoverContentWithPrevious {
        let entry: PendingEntry
        let recordId: UUID

        init() {
            recordId = UUID(uuidString: "00000000-0000-4000-8000-0000000000b1")!
            // 以前の版が書いた形。measuredAt は 2001-01-01 からの秒数
            let content = Data(
                """
                {"correct":{
                  "record":{"id":"\(recordId.uuidString)","kilograms":72,"measuredAt":780000000,
                    "timeZoneIdentifier":"Asia/Tokyo","version":2},
                  "previous":{"id":"\(recordId.uuidString)","kilograms":71,"measuredAt":780000000,
                    "timeZoneIdentifier":"Asia/Tokyo","version":1}}}
                """.utf8)
            entry = PendingEntry(
                writeId: UUID(), enqueuedAt: SyncEngine.fixtureNow,
                kind: .weightRecord, content: content)
        }

        @Test("直す前の値は読み飛ばし、直した値の書き込みとして読めること")
        func readsAsCorrection() throws {
            let write = try PendingWeightRecordWrite(entry: entry).write

            guard case .correctWeightRecord(let record) = write else {
                Issue.record("直す書き込みになっていない: \(write)")
                return
            }
            #expect(record.id == recordId)
            #expect(record.kilograms == 72)
            #expect(record.version == 2)
        }

        @Test("種類の名前も読めること")
        func readsKindName() {
            #expect(
                PendingStoreVersion1Content.kindName(of: entry.content) == .weightRecord)
        }
    }

    @Suite("アカウントの設定の送り待ちを変換するとき")
    struct AccountSettingsConversion {
        let write: PendingAccountSettingsWrite

        init() {
            write = PendingAccountSettingsWrite(
                writeId: UUID(), enqueuedAt: SyncEngine.fixtureNow,
                write: .updatingUsageData(false))
        }

        @Test("種類の名前を account-settings にすること")
        func namesKind() throws {
            let entry = try write.entry()

            #expect(entry.kind == .accountSettings)
            #expect(try PendingAccountSettingsWrite(entry: entry) == write)
        }
    }

    @Suite("送り待ちの置き場の版 1 の中身を読むとき")
    struct Version1Content {
        let content: Data
        let recordId: UUID

        init() {
            recordId = UUID(uuidString: "00000000-0000-4000-8000-0000000000b1")!
            content = Data(
                """
                {"sourceDeleted":{"recordId":"\(recordId.uuidString)"}}
                """.utf8)
        }

        @Test("中身から種類の名前を読み、同じ書き込みとして解くこと")
        func readsKindAndOperation() throws {
            let writeId = UUID()
            let entry = PendingEntry(
                writeId: writeId, enqueuedAt: SyncEngine.fixtureNow,
                kind: try #require(PendingStoreVersion1Content.kindName(of: content)),
                content: content)

            #expect(entry.kind == .weightRecord)
            #expect(
                try PendingWeightRecordWrite(entry: entry).write
                    == .sourceDeletedWeightRecord(recordId: recordId))
        }
    }

    @Suite("送り待ちの置き場の版 1 の、アカウントの設定の中身を読むとき")
    struct Version1AccountSettingsContent {
        let content: Data
        let settingsId: UUID

        init() throws {
            settingsId = try #require(UUID(uuidString: "00000000-0000-4000-8000-0000000000a1"))
            content = Data(
                """
                {"updateAccountSettings":{"id":"\(settingsId.uuidString)","sendsUsageData":false}}
                """.utf8)
        }

        @Test("中身から種類の名前を読み、同じ書き込みとして解くこと")
        func readsKindAndOperation() throws {
            let entry = PendingEntry(
                writeId: UUID(), enqueuedAt: SyncEngine.fixtureNow,
                kind: try #require(PendingStoreVersion1Content.kindName(of: content)),
                content: content)

            #expect(entry.kind == .accountSettings)
            #expect(
                try PendingAccountSettingsWrite(entry: entry).write
                    == .updateAccountSettings(id: settingsId, sendsUsageData: false))
        }
    }

    @Suite("食事を直す書き込みを足す前の版が残した、食事の送り待ちを読むとき")
    struct LeftoverMealContent {
        let createEntry: PendingEntry
        let deleteEntry: PendingEntry
        let mealId: UUID
        let photoId: UUID

        init() throws {
            mealId = try #require(UUID(uuidString: "00000000-0000-4000-8000-0000000000f1"))
            photoId = try #require(UUID(uuidString: "00000000-0000-4000-8000-0000000000c1"))
            // 前の版が書いた形。時刻は 2001-01-01 からの秒数
            createEntry = PendingEntry(
                writeId: UUID(), enqueuedAt: SyncEngine.fixtureNow, kind: .meal,
                content: Data(
                    """
                    {"create":{"_0":{"id":"\(mealId.uuidString)","eatenAt":780000000,
                      "eatenUtcOffsetSeconds":32400,"sentAt":780000060,
                      "sentTimeZoneIdentifier":"Asia/Tokyo","entry":"captured",
                      "photoIds":["\(photoId.uuidString)"]}}}
                    """.utf8))
            deleteEntry = PendingEntry(
                writeId: UUID(), enqueuedAt: SyncEngine.fixtureNow, kind: .meal,
                content: Data(#"{"delete":{"mealId":"\#(mealId.uuidString)"}}"#.utf8))
        }

        @Test("作る書き込みとして読めること")
        func readsCreate() throws {
            let write = try PendingMealWrite(entry: createEntry).write

            #expect(
                write
                    == .create(
                        Meal(
                            id: mealId, eatenAt: Date(timeIntervalSinceReferenceDate: 780_000_000),
                            eatenUtcOffsetSeconds: 32_400,
                            sentAt: Date(timeIntervalSinceReferenceDate: 780_000_060),
                            sentTimeZone: try #require(TimeZone(identifier: "Asia/Tokyo")),
                            entry: .captured(sentTextId: nil), photoIds: [photoId]),
                        sentText: nil))
        }

        @Test("添えた文を、つながる送った文章として書いて読み戻せること")
        func roundTripsSentText() throws {
            let sentText = SentText(
                id: UUID(), body: "ご飯は半分残した", sentAt: SyncEngine.fixtureNow,
                timeZone: try #require(TimeZone(identifier: "Asia/Tokyo")))
            let meal = try Meal.fixture(
                eatenAt: "2026-09-24T12:10:00+09:00", sentAt: "2026-09-24T12:15:00+09:00",
                entry: .captured(sentTextId: sentText.id))
            let write = MealWrite.create(meal, sentText: sentText)
            let pending = PendingMealWrite(enqueuedAt: SyncEngine.fixtureNow, write: write)

            #expect(try PendingMealWrite(entry: try pending.entry()).write == write)
        }

        @Test("消す書き込みとして読めること")
        func readsDelete() throws {
            #expect(try PendingMealWrite(entry: deleteEntry).write == .delete(mealId: mealId))
        }
    }

    @Test("食事の推定をやり直す送り待ちを、残した形から読めること")
    func readsMealEstimationRetry() throws {
        let mealId = try #require(UUID(uuidString: "00000000-0000-4000-8000-0000000000f1"))
        let entry = PendingEntry(
            writeId: UUID(), enqueuedAt: SyncEngine.fixtureNow, kind: .meal,
            content: Data(#"{"retryEstimation":{"mealId":"\#(mealId.uuidString)"}}"#.utf8))

        #expect(try PendingMealWrite(entry: entry).write == .retryEstimation(mealId: mealId))
    }

    @Suite("いつもの料理から食事を作る送り待ちを読むとき")
    struct UsualDishMealContent {
        let entry: PendingEntry
        let mealId: UUID
        let dishCopy: NewUsualDishMeal.DishCopy

        init() throws {
            mealId = try #require(UUID(uuidString: "00000000-0000-4000-8000-0000000000f1"))
            dishCopy = NewUsualDishMeal.DishCopy(
                dishId: try #require(UUID(uuidString: "00000000-0000-4000-8000-0000000000d1")),
                sourceDishId: try #require(
                    UUID(uuidString: "00000000-0000-4000-8000-0000000000d2")),
                ingredients: [
                    NewUsualDishMeal.IngredientCopy(
                        ingredientId: try #require(
                            UUID(uuidString: "00000000-0000-4000-8000-0000000000e1")),
                        sourceIngredientId: try #require(
                            UUID(uuidString: "00000000-0000-4000-8000-0000000000e2")))
                ])
            // この版が書く形。時刻は 2001-01-01 からの秒数
            entry = PendingEntry(
                writeId: UUID(), enqueuedAt: SyncEngine.fixtureNow, kind: .meal,
                content: Data(
                    """
                    {"createUsualDishMeal":{"_0":{"id":"\(mealId.uuidString)","eatenAt":780000000,
                      "eatenUtcOffsetSeconds":32400,"sentAt":780000000,
                      "sentTimeZoneIdentifier":"Asia/Tokyo","entry":"usual_dish","photoIds":[]},
                      "dishes":[{"dishId":"\(dishCopy.dishId.uuidString)",
                        "sourceDishId":"\(dishCopy.sourceDishId.uuidString)",
                        "ingredients":[{"ingredientId":"\(dishCopy.ingredients[0].ingredientId.uuidString)",
                          "sourceIngredientId":"\(dishCopy.ingredients[0].sourceIngredientId.uuidString)"}]}]}}
                    """.utf8))
        }

        @Test("写真の無い食事と、写しに振った ID と元の ID の対を持つ、作る書き込みとして読めること")
        func readsCopyPairs() throws {
            let write = try PendingMealWrite(entry: entry).write

            #expect(
                write
                    == .createUsualDishMeal(
                        Meal(
                            id: mealId, eatenAt: Date(timeIntervalSinceReferenceDate: 780_000_000),
                            eatenUtcOffsetSeconds: 32_400,
                            sentAt: Date(timeIntervalSinceReferenceDate: 780_000_000),
                            sentTimeZone: try #require(TimeZone(identifier: "Asia/Tokyo")),
                            entry: .usualDish, photoIds: []),
                        dishes: [dishCopy]))
        }

        @Test("書いて読み戻すと同じ書き込みになること")
        func roundTrips() throws {
            let pending = try PendingMealWrite(entry: entry)

            #expect(try PendingMealWrite(entry: try pending.entry()).write == pending.write)
        }
    }

    @Suite("料理と材料の送り待ちを変換するとき")
    struct DishAndIngredientConversion {
        let dishWrites: [PendingDishWrite]
        let ingredientWrites: [PendingIngredientWrite]

        init() throws {
            let dishId = try #require(UUID(uuidString: "00000000-0000-4000-8000-0000000000d1"))
            let ingredientId = try #require(
                UUID(uuidString: "00000000-0000-4000-8000-0000000000e1"))
            dishWrites = [
                PendingDishWrite(
                    enqueuedAt: SyncEngine.fixtureNow,
                    write: .create(
                        NewDish(id: dishId, mealId: UUID(), name: "味噌汁", positionInMeal: 2))),
                PendingDishWrite(
                    enqueuedAt: SyncEngine.fixtureNow,
                    write: .update(DishCorrection(id: dishId, name: "豚汁", quantity: nil))),
                PendingDishWrite(
                    enqueuedAt: SyncEngine.fixtureNow,
                    write: .update(
                        DishCorrection(
                            id: dishId, name: "豚汁",
                            quantity: .init(
                                value: 1.5,
                                proportionedIngredients: [
                                    .init(ingredientId: ingredientId, quantity: 120)
                                ])))),
                PendingDishWrite(enqueuedAt: SyncEngine.fixtureNow, write: .delete(dishId: dishId)),
                PendingDishWrite(
                    enqueuedAt: SyncEngine.fixtureNow,
                    write: .estimateIngredient(
                        IngredientEstimateRequest(dishId: dishId, name: "ゆで卵", amount: "1個"))),
                PendingDishWrite(
                    enqueuedAt: SyncEngine.fixtureNow,
                    write: .estimateIngredient(
                        IngredientEstimateRequest(dishId: dishId, name: "ゆで卵", amount: nil))),
            ]
            ingredientWrites = [
                IngredientWrite.update(ingredientId: ingredientId, quantity: 150),
                .enter(
                    NewIngredient(
                        id: ingredientId, dishId: dishId, name: "豚汁", quantity: 1, unit: "杯",
                        nutrients: ["energy_kcal": 720.5], positionInDish: 0,
                        replacedIngredientIds: [UUID(), UUID()])),
                .delete(ingredientId: ingredientId),
            ].map { PendingIngredientWrite(enqueuedAt: SyncEngine.fixtureNow, write: $0) }
        }

        @Test("料理の種類の名前で入り、同じ書き込みとして読み戻せること")
        func roundTripsDishWrites() throws {
            let entries = try dishWrites.map { try $0.entry() }

            #expect(entries.allSatisfy { $0.kind == .dish })
            #expect(try entries.map { try PendingDishWrite(entry: $0) } == dishWrites)
        }

        @Test("材料の種類の名前で入り、同じ書き込みとして読み戻せること")
        func roundTripsIngredientWrites() throws {
            let entries = try ingredientWrites.map { try $0.entry() }

            #expect(entries.allSatisfy { $0.kind == .ingredient })
            #expect(try entries.map { try PendingIngredientWrite(entry: $0) } == ingredientWrites)
        }
    }

    @Suite("送った文章の送り待ちを変換するとき")
    struct SentTextConversion {
        let writes: [PendingSentTextWrite]

        init() throws {
            let sentText = SentText(
                id: try #require(UUID(uuidString: "00000000-0000-4000-8000-0000000000a1")),
                body: "朝はパン、昼はうどん", sentAt: SyncEngine.fixtureNow,
                timeZone: try #require(TimeZone(identifier: "Asia/Tokyo")))
            writes = [
                PendingSentTextWrite(enqueuedAt: SyncEngine.fixtureNow, write: .create(sentText)),
                PendingSentTextWrite(
                    enqueuedAt: SyncEngine.fixtureNow,
                    write: .resendAsConversation(sentTextId: sentText.id)),
                PendingSentTextWrite(
                    enqueuedAt: SyncEngine.fixtureNow, write: .resend(sentTextId: sentText.id)),
                PendingSentTextWrite(
                    enqueuedAt: SyncEngine.fixtureNow,
                    write: .recordAsMeal(sentTextId: sentText.id)),
            ]
        }

        @Test("作る・会話として送り直す・送り直す・食事として記録するのどれも、送った文章の種類の名前で入り、同じ書き込みとして読み戻せること")
        func roundTripsSentTextWrites() throws {
            let entries = try writes.map { try $0.entry() }

            #expect(entries.map(\.kind) == [.sentText, .sentText, .sentText, .sentText])
            #expect(try entries.map { try PendingSentTextWrite(entry: $0) } == writes)
        }
    }

    @Suite("食事の直しを元に戻す送り待ちを変換するとき")
    struct MealCorrectionsUndoConversion {
        @Test("返事の種類の名前で入り、同じ書き込みとして読み戻せること")
        func roundTrips() throws {
            let write = PendingAiUtteranceWrite(
                enqueuedAt: SyncEngine.fixtureNow,
                write: .undoMealCorrections(aiUtteranceId: UUID()))

            let entry = try write.entry()

            #expect(entry.kind == .aiUtterance)
            #expect(try PendingAiUtteranceWrite(entry: entry) == write)
        }
    }

    @Suite("対象の日付を知らせがじかに持っていた版が残した、記録忘れの知らせの送り待ちを読むとき")
    struct LeftoverMissedWeightRecordNotice {
        let entry: PendingEntry
        let noticeId: UUID

        init() throws {
            noticeId = try #require(UUID(uuidString: "B57A32FD-45B8-5188-9AFC-5FB5D28C26C9"))
            // 以前の版が書いた形。issuedAt は 2001-01-01 からの秒数
            let content = Data(
                """
                {"create":{"_0":{"id":"\(noticeId.uuidString)","kind":"missed-weight-record",
                  "issuedAt":780000000,"timeZoneIdentifier":"Asia/Tokyo","targetDay":"2026-09-22"}}}
                """.utf8)
            entry = PendingEntry(
                writeId: UUID(), enqueuedAt: SyncEngine.fixtureNow, kind: .notice,
                content: content)
        }

        @Test("対象の日付を持つ記録忘れの知らせを作る書き込みとして読めること")
        func readsAsCreate() throws {
            let write = try PendingNoticeWrite(entry: entry).write

            #expect(
                write
                    == .create(
                        Notice(
                            id: noticeId,
                            kind: .missedWeightRecord(
                                targetDay: CalendarDay(year: 2026, month: 9, day: 22)),
                            issuedAt: Date(timeIntervalSinceReferenceDate: 780_000_000),
                            timeZone: try #require(TimeZone(identifier: "Asia/Tokyo")),
                            response: nil)))
        }
    }

    @Suite("目標を立てる知らせの送り待ちを変換するとき")
    struct GoalSetupNoticeConversion {
        let write: PendingNoticeWrite

        init() throws {
            write = PendingNoticeWrite(
                enqueuedAt: SyncEngine.fixtureNow,
                write: .create(
                    Notice(
                        id: Notice.id(of: .goalSetup), kind: .goalSetup,
                        issuedAt: SyncEngine.fixtureNow,
                        timeZone: try #require(TimeZone(identifier: "Asia/Tokyo")),
                        response: nil)))
        }

        @Test("知らせの種類の名前で入り、対象の日付を持たずに、同じ書き込みとして読み戻せること")
        func roundTripsWithoutTargetDay() throws {
            let entry = try write.entry()

            #expect(entry.kind == .notice)
            #expect(try PendingNoticeWrite(entry: entry) == write)
            #expect(!String(decoding: entry.content, as: UTF8.self).contains("targetDay"))
        }
    }

    @Suite("読めない中身のとき")
    struct InvalidContent {
        @Test("種類の名前を読めず、書き込みにも解けないこと")
        func failsToRead() {
            let content = Data("{}".utf8)
            let entry = PendingEntry(
                writeId: UUID(), enqueuedAt: SyncEngine.fixtureNow, kind: .weightRecord,
                content: content)

            #expect(PendingStoreVersion1Content.kindName(of: content) == nil)
            #expect(throws: PendingEntry.InvalidContentError(kind: .weightRecord)) {
                try PendingWeightRecordWrite(entry: entry)
            }
        }
    }

    @Suite("ほかの種類の名前の送り待ちのとき")
    struct OtherKind {
        let entry: PendingEntry

        init() throws {
            let record = try WeightRecord.manual(
                72.4, at: "2026-09-24T07:12:00+09:00", in: "Asia/Tokyo")
            let content = try PendingWeightRecordWrite(
                enqueuedAt: SyncEngine.fixtureNow, write: .createWeightRecord(record)
            ).entry().content
            entry = PendingEntry(
                writeId: UUID(), enqueuedAt: SyncEngine.fixtureNow, kind: .accountSettings,
                content: content)
        }

        @Test("中身が読める形でも、種類の名前が違えば読まないこと")
        func rejectsByKindName() {
            #expect(throws: PendingEntry.InvalidContentError(kind: .accountSettings)) {
                try PendingWeightRecordWrite(entry: entry)
            }
        }
    }
}
