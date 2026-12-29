import Foundation
import NuToriAPI
import NuToriCore
import NuToriTestSupport
import Testing

extension SyncEngineTests {
    @Suite("食事と推定の状態の同期")
    struct MealKind {
        @Suite("食事を記録したとき")
        struct Recording {
            let store: SyncBoxMock<RecordCacheMock>
            let transport: ClientTransportMock
            let engine: SyncEngine
            let edit: UserEdit
            let timeZone: TimeZone

            init() async throws {
                store = try .ok()
                transport = .sync()
                let photos = MealPhotos.fixture()
                engine = .fixture(store: store, transport: transport, mealPhotos: photos)
                edit = try await photos.capturingLunch(typed: " ご飯は半分残した\n")
                timeZone = try #require(TimeZone(identifier: "Asia/Tokyo"))
            }

            @Test("送り待ちに食事の種類の名前で1件入れてから、キャッシュに食事と、食事と読み分け済みの文を置くこと")
            func enqueuesThenCaches() async throws {
                let outcome = try await engine.apply(edit, in: timeZone)

                #expect(outcome == .written(recordCount: 1))
                #expect(store.entries.map(\.kind) == [.meal])
                #expect(
                    store.saves == [
                        .pending(added: 1, removed: 0), .cache(changes: 1, afterSequence: nil),
                        .cache(changes: 1, afterSequence: nil),
                        .cache(changes: 1, afterSequence: nil),
                    ])
                let meal = try #require(store.cache.meals.values.first)
                let sentText = try #require(store.cache.sentTexts.values.first)
                #expect(meal.entry == .captured(sentTextId: sentText.id))
                #expect(sentText.body == "ご飯は半分残した")
                #expect(sentText.sentAt == meal.sentAt)
                #expect(
                    store.cache.sentTextStatuses[sentText.id]
                        == SentTextStatus(classification: .meal, reply: .notRequested))
            }

            @Test("送ると、食事の時刻・時差・送った時刻・タイムゾーン・入口・写真と、前後の空白を除いた添えた文を、作る書き込みで送ること")
            func sendsCreateMeal() async throws {
                _ = try await engine.apply(edit, in: timeZone)
                let meal = try #require(store.cache.meals.values.first)
                let photoId = try #require(meal.photoIds.first)
                let sentTextId = try #require(meal.sentTextId)

                _ = try await engine.sync()

                let writes = try #require(transport.pushBodies.first).writes
                let write = try #require(writes.first)
                #expect(
                    writes == [
                        .createMeal(
                            writeId: write.writeId,
                            meal: try .lunch(
                                id: meal.id, photoId: photoId, sentTextId: sentTextId),
                            sentText: try .leftHalfOfRice(id: sentTextId))
                    ])
                #expect(store.entries.isEmpty)
            }
        }

        @Suite("添えた文が空白だけの、2枚の写真の下書きを記録したとき")
        struct RecordingTwoPhotos {
            let store: SyncBoxMock<RecordCacheMock>
            let engine: SyncEngine
            let edit: UserEdit
            let draft: ComposerDraft

            init() async throws {
                store = try .ok()
                let photos = MealPhotos.fixture()
                engine = .fixture(store: store, transport: .sync(), mealPhotos: photos)
                (edit, draft) = try await photos.recording(
                    [(.takenAtLunch(), Data([0x01])), (.takenAtLunch(), Data([0x02]))],
                    typed: " \n")
            }

            @Test("下書きの食事の ID と写真の並びのまま、添えた文の無い1食にすること")
            func keepsDraftIds() async throws {
                _ = try await engine.apply(edit, in: .gmt)

                let meal = try #require(store.cache.meals.values.first)
                #expect(meal.id == draft.mealId)
                #expect(meal.photoIds == draft.photos.map(\.id))
                #expect(meal.entry == .captured(sentTextId: nil))
                #expect(store.cache.sentTexts.isEmpty)
            }

            @Test("同じ下書きをもう一度記録しても、書けたと返し、食事も送り待ちも増やさないこと")
            func recordsOnce() async throws {
                _ = try await engine.apply(edit, in: .gmt)
                let again = try await engine.apply(edit, in: .gmt)

                #expect(again == .written(recordCount: 1))
                #expect(store.cache.meals.count == 1)
                #expect(store.entries.count == 1)
            }
        }

        @Suite("撮った写真と選んだ写真の、2食に分かれる下書きに文を添えて記録したとき")
        struct RecordingSplitMeals {
            let store: SyncBoxMock<RecordCacheMock>
            let transport: ClientTransportMock
            let engine: SyncEngine
            let edit: UserEdit
            let draft: ComposerDraft
            let timeZone: TimeZone

            init() async throws {
                store = try .ok()
                transport = .sync()
                let photos = MealPhotos.fixture()
                engine = .fixture(store: store, transport: transport, mealPhotos: photos)
                (edit, draft) = try await photos.recording(
                    [
                        (.taken(at: 12, 20, entry: .captured), Data([0x01])),
                        (.taken(at: 12, 10, entry: .picked), Data([0x02])),
                        (.taken(at: 7, 30, entry: .captured), Data([0x03])),
                    ], typed: "どちらも半分残した")
                timeZone = try #require(TimeZone(identifier: "Asia/Tokyo"))
            }

            @Test("食事の数だけの送り待ちを一度に入れ、キャッシュには、1つの文を先に、それを添えた食事を最後に置くこと")
            func writesAllMealsAtOnce() async throws {
                let outcome = try await engine.apply(edit, in: timeZone)

                #expect(outcome == .written(recordCount: 2))
                #expect(
                    store.saves == [
                        .pending(added: 2, removed: 0), .cache(changes: 1, afterSequence: nil),
                        .cache(changes: 1, afterSequence: nil),
                        .cache(changes: 2, afterSequence: nil),
                    ])
                #expect(store.cache.sentTexts.values.map(\.id) == [draft.sentTextId])
                #expect(
                    store.cache.meals.values.map(\.sentTextId)
                        == [draft.sentTextId, draft.sentTextId])
            }

            @Test("1食目の ID を下書きの食事の ID、2食目の ID をその食事の最初の写真の ID にし、入口も最初の写真のものにすること")
            func takesIdsFromDraft() async throws {
                _ = try await engine.apply(edit, in: timeZone)

                let breakfast = try #require(store.cache.meals[draft.mealId])
                #expect(breakfast.photoIds == [draft.photos[2].id])
                #expect(breakfast.entry == .captured(sentTextId: draft.sentTextId))
                let lunch = try #require(store.cache.meals[draft.photos[1].id])
                #expect(lunch.photoIds == [draft.photos[1].id, draft.photos[0].id])
                #expect(lunch.entry == .picked(sentTextId: draft.sentTextId))
            }

            @Test("同じ下書きをもう一度記録しても、食事の数を書けたと返し、食事も送り待ちも増やさないこと")
            func recordsOnce() async throws {
                _ = try await engine.apply(edit, in: timeZone)
                let again = try await engine.apply(edit, in: timeZone)

                #expect(again == .written(recordCount: 2))
                #expect(store.cache.meals.count == 2)
                #expect(store.entries.count == 2)
            }

            @Test("送ると、どの食事を作る書き込みにも、同じ文を入れること")
            func sendsSameTextWithEveryMeal() async throws {
                _ = try await engine.apply(edit, in: timeZone)

                _ = try await engine.sync()

                let writes = try #require(transport.pushBodies.first).writes
                let sentTextIds = writes.map { write -> UUID? in
                    if case .createMeal(_, _, let sentText) = write { sentText?.id } else { nil }
                }
                #expect(sentTextIds == [draft.sentTextId, draft.sentTextId])
            }
        }

        @Suite("2食に分かれる下書きを記録して、送り待ちに入れたあとキャッシュに書けなかったとき")
        struct ResendingAfterCacheFailure {
            struct SaveFailure: Error {}

            @Test("1時間後に同じ下書きをもう一度送っても、送り待ちの食事と文の ID が増えないこと")
            func keepsIds() async throws {
                let photos = MealPhotos.fixture()
                let (edit, draft) = try await photos.recording(
                    [
                        (.taken(at: 7, 30, entry: .captured), Data([0x01])),
                        (.withoutTakenTime(), Data([0x02])),
                    ], typed: "どちらも半分残した")
                let failing = SyncBoxMock<RecordCacheMock>.cacheSaveError(SaveFailure())
                await #expect(throws: SaveFailure.self) {
                    _ = try await SyncEngine.fixture(
                        store: failing, transport: .sync(), mealPhotos: photos
                    ).apply(edit, in: .gmt)
                }
                #expect(failing.entries.count == 2)

                let store = try SyncBoxMock<RecordCacheMock>.ok(pendingEntries: failing.entries)
                let outcome = try await SyncEngine.fixture(
                    store: store, transport: .sync(), mealPhotos: photos
                ).apply(
                    .recordPhotoMeals(draft, sentAt: .addedAt + 60 * 60), in: .gmt)

                #expect(outcome == .written(recordCount: 2))
                #expect(store.cache.meals.count == 2)
                let created = try store.entries.compactMap { entry -> Meal? in
                    guard case .create(let meal, _) = try PendingMealWrite(entry: entry).write
                    else { return nil }
                    return meal
                }
                #expect(created.count == 4)
                #expect(Set(created.map(\.id)) == Set(store.cache.meals.keys))
                #expect(Set(created.map(\.sentTextId)) == [draft.sentTextId])
            }
        }

        @Suite("つながらないときに食事を消したとき")
        struct DeletingOffline {
            let store: SyncBoxMock<RecordCacheMock>
            let engine: SyncEngine
            let meal: Meal
            let card: MealCard

            init() async throws {
                store = try .ok()
                let photos = MealPhotos.fixture()
                engine = .fixture(
                    store: store, transport: .error(URLError(.notConnectedToInternet)),
                    mealPhotos: photos)
                meal = try await engine.recordLunch(in: store, keepingIn: photos)
                try await store.apply(
                    SyncBoxResult(changes: [
                        .mealEstimationStatus(
                            SyncedMealEstimationStatus(mealId: meal.id, status: .awaitingPhotos)),
                        .mealFeedback(
                            .init(mealId: meal.id, body: "消える食事のひとこと", asksSetting: false)),
                        .amountQuestion(
                            .init(
                                mealId: meal.id, ingredientId: UUID(), subject: "ご飯",
                                estimatedGrams: 200, choices: [], answer: nil)),
                    ]))
                card = MealCard(meal: meal, status: .awaitingPhotos, recordedOnThisDevice: true)
            }

            @Test("その場で食事と推定の状態とひとことと主食の量の質問をキャッシュから消すこと")
            func removesFromCacheAtOnce() async throws {
                _ = try await engine.apply(
                    .deleteMeal(card, deletedAt: SyncEngine.fixtureNow), in: .gmt)

                #expect(store.cache.meals[meal.id] == nil)
                #expect(store.cache.estimationStatuses[meal.id] == nil)
                #expect(store.cache.mealFeedbacks[meal.id] == nil)
                #expect(store.cache.amountQuestionCache.all().isEmpty)
            }

            @Test("その場で、その食事の料理・材料・料理の推定の状態をキャッシュから消し、ほかの食事のものは残すこと")
            func removesDishesOfMealAtOnce() async throws {
                let dishId = UUID()
                let otherDishId = UUID()
                let otherMealId = UUID()
                try await store.apply(
                    SyncBoxResult(
                        changes: [
                            .dish(
                                SyncedDish(
                                    id: dishId, mealId: meal.id, name: "うどん", quantity: nil,
                                    positionInMeal: 0, version: 1)),
                            .dishEstimationStatus(.init(dishId: dishId, status: .estimated)),
                            .ingredient(.udon(dishId: dishId)),
                            .dish(
                                SyncedDish(
                                    id: otherDishId, mealId: otherMealId, name: "うどん",
                                    quantity: nil, positionInMeal: 0, version: 1)),
                            .dishEstimationStatus(.init(dishId: otherDishId, status: .estimated)),
                            .ingredient(.udon(dishId: otherDishId)),
                        ]))

                _ = try await engine.apply(
                    .deleteMeal(card, deletedAt: SyncEngine.fixtureNow), in: .gmt)

                #expect(Set(store.cache.dishes.keys) == [otherDishId])
                #expect(Set(store.cache.dishEstimationStatuses.keys) == [otherDishId])
                #expect(store.cache.ingredients.values.map(\.dishId) == [otherDishId])
            }

            @Test("消す書き込みを送り待ちに残すこと")
            func keepsDeleteWritePending() async throws {
                _ = try await engine.apply(
                    .deleteMeal(card, deletedAt: SyncEngine.fixtureNow), in: .gmt)
                _ = try await engine.sync()

                #expect(store.entries.map(\.kind) == [.meal, .meal])
            }
        }

        @Suite("消した食事を送るとき")
        struct SendingDeletion {
            let store: SyncBoxMock<RecordCacheMock>
            let transport: ClientTransportMock
            let engine: SyncEngine
            let meal: Meal
            let photoId: UUID

            init() async throws {
                store = try .ok()
                transport = .sync()
                let photos = MealPhotos.fixture()
                engine = .fixture(store: store, transport: transport, mealPhotos: photos)
                meal = try await engine.recordLunch(in: store, keepingIn: photos)
                photoId = try #require(meal.photoIds.first)
                _ = try await engine.apply(
                    .deleteMeal(
                        MealCard(meal: meal, status: nil, recordedOnThisDevice: true),
                        deletedAt: SyncEngine.fixtureNow),
                    in: .gmt)
            }

            @Test("作る書き込みのあとに、食事の ID を添えた消す書き込みを送ること")
            func sendsDeleteAfterCreate() async throws {
                _ = try await engine.sync()

                let writes = try #require(transport.pushBodies.first).writes
                try #require(writes.count == 2)
                let sentTextId = try #require(meal.sentTextId)
                #expect(
                    writes == [
                        .createMeal(
                            writeId: writes[0].writeId,
                            meal: try .lunch(
                                id: meal.id, photoId: photoId, sentTextId: sentTextId),
                            sentText: try .leftHalfOfRice(id: sentTextId)),
                        .deleteMeal(writeId: writes[1].writeId, mealId: meal.id),
                    ])
            }
        }

        @Suite("サーバーが作る書き込みを受け付けず、サーバーに食事が無いとき")
        struct RejectedWithoutValue {
            let store: SyncBoxMock<RecordCacheMock>
            let engine: SyncEngine
            let meal: Meal

            init() async throws {
                store = try .ok()
                let photos = MealPhotos.fixture()
                engine = .fixture(
                    store: store,
                    transport: .sync(rejectedWriteIndexes: [0], currents: [0: .absent]),
                    mealPhotos: photos)
                meal = try await engine.recordLunch(in: store, keepingIn: photos)
            }

            @Test("食事と添えた文をキャッシュから外し、記録できなかった食事として返すこと")
            func removesMealAndReturnsLine() async throws {
                let result = try await engine.sync()

                #expect(store.cache.meals[meal.id] == nil)
                #expect(store.cache.sentTexts.isEmpty)
                #expect(result.rejectedWrites.map(\.record) == [.meal(meal)])
            }
        }

        @Suite("サーバーが作る書き込みを受け付けず、食事が消されていたとき")
        struct RejectedForDeletedMeal {
            let engine: SyncEngine

            init() throws {
                let meal = Meal(
                    id: try #require(UUID(uuidString: "00000000-0000-4000-8000-0000000000f1")),
                    draft: try .lunch(), sentTextId: nil)
                engine = .fixture(
                    store: try .ok(pendingEntries: [
                        try PendingMealWrite(
                            writeId: UUID(), enqueuedAt: SyncEngine.fixtureNow,
                            write: .create(meal, sentText: nil)
                        ).entry()
                    ]),
                    transport: .sync(
                        rejectedWriteIndexes: [0], currents: [0: .deletedMeal(mealId: meal.id)]))
            }

            @Test("消えた食事の行は出さないこと")
            func returnsNoLine() async throws {
                let result = try await engine.sync()

                #expect(result.rejectedWrites.isEmpty)
            }
        }

        @Suite("食事の時刻を直したとき")
        struct CorrectingEatenAt {
            let store: SyncBoxMock<RecordCacheMock>
            let transport: ClientTransportMock
            let engine: SyncEngine
            let meal: Meal
            let card: MealCard
            let correctedEatenAt: Date

            init() async throws {
                store = try .ok()
                transport = .sync()
                let photos = MealPhotos.fixture()
                engine = .fixture(store: store, transport: transport, mealPhotos: photos)
                meal = try await engine.recordLunch(in: store, keepingIn: photos)
                card = MealCard(meal: meal, status: nil, recordedOnThisDevice: true)
                correctedEatenAt = Date(timeIntervalSince1970: 1_790_073_600)
            }

            @Test("送り待ちに入れてから、キャッシュの食事の撮った時刻だけを直すこと")
            func enqueuesThenCaches() async throws {
                _ = try await engine.apply(
                    .correctMealTime(card, eatenAt: correctedEatenAt), in: .gmt)

                #expect(store.entries.map(\.kind) == [.meal, .meal])
                #expect(
                    store.saves.suffix(2) == [
                        .pending(added: 1, removed: 0), .cache(changes: 1, afterSequence: nil),
                    ])
                let cached = try #require(store.cache.meals[meal.id])
                #expect(cached.eatenAt == correctedEatenAt)
                #expect(cached.eatenUtcOffsetSeconds == meal.eatenUtcOffsetSeconds)
                #expect(cached.sentAt == meal.sentAt)
                #expect(cached.entry == meal.entry)
            }

            @Test("送ると、食事の ID と直した時刻を、食事を直す書き込みで送ること")
            func sendsUpdateMeal() async throws {
                _ = try await engine.apply(
                    .correctMealTime(card, eatenAt: correctedEatenAt), in: .gmt)

                _ = try await engine.sync()

                let writes = try #require(transport.pushBodies.first).writes
                try #require(writes.count == 2)
                #expect(
                    writes[1]
                        == .updateMeal(
                            writeId: writes[1].writeId, mealId: meal.id,
                            eatenAt: correctedEatenAt))
            }

            @Suite("日をまたいで直したとき")
            struct AcrossDays {
                let store: SyncBoxMock<RecordCacheMock>
                let engine: SyncEngine
                let meal: Meal
                let card: MealCard
                let previousNight: Date

                init() async throws {
                    let base = try await CorrectingEatenAt()
                    store = base.store
                    engine = base.engine
                    meal = base.meal
                    card = base.card
                    previousNight = try Date("2026-09-21T23:30:00+09:00", strategy: .iso8601)
                }

                @Test("食事の日が直した日に移り、カードを置く日は送った日のままのこと")
                func movesDayButNotCardDay() async throws {
                    _ = try await engine.apply(
                        .correctMealTime(card, eatenAt: previousNight), in: .gmt)

                    let cached = try #require(store.cache.meals[meal.id])
                    #expect(cached.day == CalendarDay(year: 2026, month: 9, day: 21))
                    #expect(cached.cardDay == meal.cardDay)
                }
            }

            @Suite("今と同じ時刻に直したとき")
            struct SameTime {
                let store: SyncBoxMock<RecordCacheMock>
                let engine: SyncEngine
                let meal: Meal
                let card: MealCard

                init() async throws {
                    let base = try await CorrectingEatenAt()
                    store = base.store
                    engine = base.engine
                    meal = base.meal
                    card = base.card
                }

                @Test("何も送り待ちに入れないこと")
                func ignoresSameTime() async throws {
                    _ = try await engine.apply(
                        .correctMealTime(card, eatenAt: meal.eatenAt), in: .gmt)

                    #expect(store.entries.map(\.kind) == [.meal])
                }
            }

            @Suite("キャッシュに無い食事を直すとき")
            struct UnknownMeal {
                let engine: SyncEngine
                let correctedEatenAt: Date
                let unknownCard: MealCard

                init() async throws {
                    let base = try await CorrectingEatenAt()
                    engine = base.engine
                    correctedEatenAt = base.correctedEatenAt
                    unknownCard = MealCard(
                        meal: Meal(id: UUID(), draft: try .lunch(), sentTextId: nil),
                        status: nil,
                        recordedOnThisDevice: true)
                }

                @Test("直さずに投げること")
                func throwsForUnknownMeal() async throws {
                    await #expect(
                        throws: SyncEngine.UnknownRecordError(recordId: unknownCard.meal.id)
                    ) {
                        _ = try await engine.apply(
                            .correctMealTime(unknownCard, eatenAt: correctedEatenAt), in: .gmt)
                    }
                }
            }
        }

        @Suite("サーバーが時刻を直す書き込みを受け付けず、食事が消されていたとき")
        struct CorrectionRejectedForDeletedMeal {
            let store: SyncBoxMock<RecordCacheMock>
            let engine: SyncEngine
            let meal: Meal

            init() async throws {
                store = try .ok()
                engine = .fixture(
                    store: store,
                    transport: .sync(
                        rejectedWriteIndexes: [1],
                        currents: [
                            1: .deletedMeal(
                                mealId: try #require(
                                    UUID(uuidString: "00000000-0000-4000-8000-0000000000f1")))
                        ]))
                meal = Meal(
                    id: try #require(UUID(uuidString: "00000000-0000-4000-8000-0000000000f1")),
                    draft: try .lunch(), sentTextId: nil)
                try await store.apply(
                    MealSyncing().recording(
                        [meal], sentText: nil,
                        enqueuing: [
                            PendingMealWrite(
                                enqueuedAt: SyncEngine.fixtureNow,
                                write: .create(meal, sentText: nil))
                        ]))
                _ = try await engine.apply(
                    .correctMealTime(
                        MealCard(meal: meal, status: nil, recordedOnThisDevice: true),
                        eatenAt: meal.eatenAt.addingTimeInterval(-600)),
                    in: .gmt)
            }

            @Test("削除の印を当てて、キャッシュから食事を消すこと")
            func removesMeal() async throws {
                _ = try await engine.sync()

                #expect(store.cache.meals[meal.id] == nil)
                #expect(store.entries.isEmpty)
            }
        }

        @Suite("食事と推定の状態の変更を取りに行ったとき")
        struct Pulling {
            let store: SyncBoxMock<RecordCacheMock>
            let engine: SyncEngine
            let keptId: UUID
            let deletedId: UUID

            init() throws {
                keptId = try #require(UUID(uuidString: "00000000-0000-4000-8000-0000000000f1"))
                deletedId = try #require(UUID(uuidString: "00000000-0000-4000-8000-0000000000f2"))
                store = try .ok()
                engine = .fixture(
                    store: store,
                    transport: .sync(pullPages: [
                        """
                        {"changes":[
                          {"sequence":1,"kind":"meal_estimation_status","recordId":"\(keptId.uuidString)",
                           "record":{"mealId":"\(keptId.uuidString)","status":"estimating"}},
                          \(Self.mealChange(sequence: 2, id: keptId)),
                          \(Self.mealChange(sequence: 3, id: deletedId)),
                          {"sequence":4,"kind":"meal_estimation_status","recordId":"\(deletedId.uuidString)",
                           "record":{"mealId":"\(deletedId.uuidString)","status":"failed"}},
                          {"sequence":5,"kind":"meal_estimation_status_deletion","recordId":"\(deletedId.uuidString)","record":{}},
                          {"sequence":6,"kind":"meal_deletion","recordId":"\(deletedId.uuidString)","record":{}}
                        ],"hasMore":false,"nextAfterSequence":6,"startedOn":null}
                        """
                    ]))
            }

            static func mealChange(sequence: Int, id: UUID) -> String {
                """
                {"sequence":\(sequence),"kind":"meal","recordId":"\(id.uuidString)",
                 "record":{"id":"\(id.uuidString)","eatenAt":1790046600000,"eatenAtUtcOffsetSeconds":32400,
                   "sentAt":1790046660000,"sentTimeZone":"Asia/Tokyo","entryMethod":"picked",
                   "photos":[{"id":"00000000-0000-4000-8000-0000000000c1"}]}}
                """
            }

            @Test("食事より先に届いた推定の状態も、食事と一緒にキャッシュに当てること")
            func appliesMealAndStatus() async throws {
                _ = try await engine.sync()

                #expect(store.cache.meals[keptId]?.entry == .picked(sentTextId: nil))
                #expect(store.cache.estimationStatuses[keptId] == .estimating)
            }

            @Test("削除の印の食事と推定の状態をキャッシュから消すこと")
            func removesDeleted() async throws {
                _ = try await engine.sync()

                #expect(store.cache.meals[deletedId] == nil)
                #expect(store.cache.estimationStatuses[deletedId] == nil)
            }
        }

        @Suite("推定の状態の種類の送り待ちがあるとき")
        struct PendingServerOnlyKind {
            let engine: SyncEngine

            init() throws {
                engine = .fixture(
                    store: try .ok(pendingEntries: [
                        PendingEntry(
                            writeId: UUID(), enqueuedAt: SyncEngine.fixtureNow,
                            kind: .mealEstimationStatus, content: Data())
                    ]),
                    transport: .sync())
            }

            @Test("サーバーだけが書く種類として、送らずに投げること")
            func throwsServerOnly() async throws {
                await #expect(throws: UnknownRecordKindError.serverOnly(.mealEstimationStatus)) {
                    _ = try await engine.sync()
                }
            }
        }

        @Suite("読める種類に食事・推定の状態・料理・材料が増えた版で、更新して最初に開いたとき")
        struct AfterUpdateAddingMealKinds {
            let store: SyncBoxMock<RecordCacheMock>
            let transport: ClientTransportMock
            let engine: SyncEngine

            init() throws {
                store = try .ok(
                    state: .fixture(
                        afterSequence: 120, hasCompletedInitialPull: true,
                        readableKinds: [.accountSettings, .weightRecord]))
                transport = .sync()
                engine = .fixture(
                    store: store, transport: transport,
                    readableKinds: RecordKindRegistry<RecordCacheMock>.ok().names)
            }

            @Test("続きの位置を保ったまま増えた種類だけを取り、読める種類に食事・推定の状態・料理・材料を足すこと")
            func pullsOnlyAddedKinds() async throws {
                _ = try await engine.sync()

                let pulledKinds = try #require(transport.historyQueries.first).kinds
                #expect(try transport.pullQueries.map { $0["afterSequence"] } == ["120"])
                #expect(pulledKinds.contains("meal"))
                #expect(!pulledKinds.contains("weight_record"))
                #expect(
                    store.state?.readableKinds.isSuperset(of: [
                        .accountSettings, .dish, .ingredient, .meal, .mealEstimationStatus,
                        .weightRecord,
                    ]) == true)
            }
        }
    }
}

extension SyncEngine {
    fileprivate nonisolated func recordLunch(
        in store: SyncBoxMock<RecordCacheMock>, keepingIn photos: MealPhotos
    ) async throws -> Meal {
        let before = Set(store.cache.meals.keys)
        let outcome = try await apply(
            photos.capturingLunch(typed: "ご飯は半分残した"),
            in: try #require(TimeZone(identifier: "Asia/Tokyo")))
        try #require(outcome == .written(recordCount: 1))
        return try #require(store.cache.meals.values.first { !before.contains($0.id) })
    }
}

extension MealDraft {
    fileprivate static func lunch() throws -> MealDraft {
        let meals = MealDraft.meals(
            from: [.takenAtLunch()], sentAt: Date(timeIntervalSince1970: 1_790_046_660),
            deviceTimeZone: try #require(TimeZone(identifier: "Asia/Tokyo")))
        return try #require(meals.first)
    }
}

extension SyncedMeal {
    fileprivate static func lunch(id: UUID, photoId: UUID, sentTextId: UUID) throws
        -> SyncedMeal
    {
        SyncedMeal(
            id: id,
            eatenAt: Date(timeIntervalSince1970: 1_790_046_600),
            eatenUtcOffsetSeconds: 32_400,
            sentAt: Date(timeIntervalSince1970: 1_790_046_660),
            sentTimeZone: try #require(TimeZone(identifier: "Asia/Tokyo")),
            entryMethod: .captured(sentTextId: sentTextId),
            photoIds: [photoId]
        )
    }
}

extension SyncedSentText {
    fileprivate static func leftHalfOfRice(id: UUID) throws -> SyncedSentText {
        SyncedSentText(
            id: id, body: "ご飯は半分残した",
            sentAt: Date(timeIntervalSince1970: 1_790_046_660),
            timeZone: try #require(TimeZone(identifier: "Asia/Tokyo")))
    }
}

extension SyncedIngredient {
    fileprivate static func udon(dishId: UUID) -> SyncedIngredient {
        SyncedIngredient(
            id: UUID(), dishId: dishId, name: "ゆでうどん", quantity: 1, quantitySource: .estimated,
            unit: "玉", edibleGramsPerUnit: 200, positionInDish: 0, nutrientSource: .estimated,
            nutrients: ["energy_kcal": 95])
    }
}
