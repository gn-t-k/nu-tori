import Foundation
import NuToriAPI
import NuToriCore
import NuToriTestSupport
import Testing

extension SyncEngineTests {
    @Suite("食事の写真の同期")
    struct MealPhotoKind {
        @Suite("写真の食事を記録したとき")
        struct Recording {
            let uploader: MealPhotoUploaderMock
            let photos: MealPhotos
            let store: SyncBoxMock<RecordCacheMock>
            let engine: SyncEngine
            let original: Data
            let edit: UserEdit

            init() async throws {
                uploader = .ok()
                photos = .fixture(uploader: uploader)
                store = try .ok()
                engine = .fixture(store: store, transport: .sync(), mealPhotos: photos)
                original = Data([0x0A, 0x0B])
                edit = try await photos.capturingLunch([original])
            }

            @Test("元の大きさの写真をアプリの中に置き、食事の ID を添えて縮小版を裏で送り始めること")
            func keepsAndUploads() async throws {
                _ = try await engine.apply(edit, in: .gmt)

                let meal = try #require(store.cache.meals.values.first)
                let photoId = try #require(meal.photoIds.first)
                let file = try #require(await photos.photoFile(mealId: meal.id, photoId: photoId))
                #expect(try Data(contentsOf: file) == original)
                #expect(
                    uploader.started.map(\.upload)
                        == [MealPhotoUpload(mealId: meal.id, photoId: photoId)])
            }
        }

        @Suite("写真の食事を記録して、送り待ちとキャッシュに書けなかったとき")
        struct RecordingUnsaved {
            struct SaveFailure: Error {}

            let uploader: MealPhotoUploaderMock
            let photos: MealPhotos
            let engine: SyncEngine

            init() {
                uploader = .ok()
                photos = .fixture(uploader: uploader)
                engine = .fixture(
                    store: .error(SaveFailure(), writesOnly: true), transport: .sync(),
                    mealPhotos: photos)
            }

            @Test("置いた元の写真と縮小版を消し、送り始めた縮小版を取り消すこと")
            func discardsKeptPhotos() async throws {
                let edit = try await photos.capturingLunch()

                await #expect(throws: SaveFailure.self) {
                    _ = try await engine.apply(edit, in: .gmt)
                }

                let mealId = try #require(uploader.started.first?.upload.mealId)
                #expect(await !photos.holdsOriginals(ofMeal: mealId))
                #expect(await photos.pendingUploadCount() == 0)
                #expect(uploader.cancelledMealIds == [mealId])
            }

            @Test("入力欄の下書きは、写真ごと残すこと")
            func leavesDraft() async throws {
                let (edit, draft) = try await photos.recording(
                    [(.takenAtLunch(), Data([0x01]))], typed: "ご飯は半分残した")

                _ = try? await engine.apply(edit, in: .gmt)

                #expect(await photos.draft() == draft)
            }
        }

        @Suite("2食に分かれる下書きのうち、あとの食事の写真を置けなかったとき")
        struct RecordingSplitMealsUnkept {
            struct UnreadablePhoto: Error {}

            @Test("どの食事も記録せず、先に置いた写真も消し、入力欄の下書きは残すこと")
            func recordsNothing() async throws {
                let uploader = MealPhotoUploaderMock.ok()
                let photos = MealPhotos.fixture(
                    uploader: uploader,
                    downscale: { original in
                        guard original != Data([0x02]) else { throw UnreadablePhoto() }
                        return original
                    })
                let store = try SyncBoxMock<RecordCacheMock>.ok()
                let engine = SyncEngine.fixture(
                    store: store, transport: .sync(), mealPhotos: photos)
                let (edit, draft) = try await photos.recording([
                    (.taken(at: 7, 30, entry: .captured), Data([0x01])),
                    (.taken(at: 12, 10, entry: .picked), Data([0x02])),
                ])

                await #expect(throws: UnreadablePhoto.self) {
                    _ = try await engine.apply(edit, in: .gmt)
                }

                #expect(store.entries.isEmpty)
                #expect(store.cache.meals.isEmpty)
                #expect(uploader.started.map(\.upload.mealId) == [draft.mealId])
                #expect(uploader.inFlight.isEmpty)
                #expect(await photos.pendingUploadCount() == 0)
                #expect(await !photos.holdsOriginals(ofMeal: draft.mealId))
                #expect(await photos.draft() == draft)
            }
        }

        @Suite("写真の送り残しがあるとき")
        struct PendingPhotos {
            let transport: ClientTransportMock
            let engine: SyncEngine

            init() async throws {
                transport = .sync()
                let photos = MealPhotos.fixture()
                engine = .fixture(store: try .ok(), transport: transport, mealPhotos: photos)
                for _ in 0..<2 {
                    _ = try await engine.apply(try await photos.capturingLunch(), in: .gmt)
                }
            }

            @Test("送る要求と取りに行く要求に、写真の送り残しの数を添えること")
            func attachesPendingPhotoCount() async throws {
                _ = try await engine.sync()

                #expect(try transport.pushBodies.first?.clientState.pendingPhotoCount == 2)
                #expect(try transport.pullQueries.first?["pendingPhotoCount"] == "2")
            }
        }

        @Suite("食事の削除の印が届いたとき")
        struct PulledDeletion {
            let uploader: MealPhotoUploaderMock
            let photos: MealPhotos
            let engine: SyncEngine
            let meal: Meal

            init() async throws {
                uploader = .ok()
                photos = .fixture(uploader: uploader)
                let store = try SyncBoxMock<RecordCacheMock>.ok()
                _ = try await SyncEngine.fixture(
                    store: store, transport: .error(URLError(.notConnectedToInternet)),
                    mealPhotos: photos
                ).apply(try await photos.capturingLunch(), in: .gmt)
                meal = try #require(store.cache.meals.values.first)
                engine = .fixture(
                    store: store,
                    transport: .sync(pullPages: [
                        """
                        {"changes":[
                          {"sequence":1,"kind":"meal_deletion","recordId":"\(meal.id.uuidString)","record":{}}
                        ],"hasMore":false,"nextAfterSequence":1,"startedOn":null}
                        """
                    ]),
                    mealPhotos: photos)
            }

            @Test("その食事のアプリの中の写真を消し、写真の送り残しを取り消すこと")
            func discardsPhotos() async throws {
                _ = try await engine.sync()

                let photoId = try #require(meal.photoIds.first)
                #expect(await photos.photoFile(mealId: meal.id, photoId: photoId) == nil)
                #expect(await photos.pendingUploadCount() == 0)
                #expect(uploader.cancelledMealIds == [meal.id])
            }
        }

        @Suite("サーバーが作る書き込みを受け付けず、サーバーに食事が無いとき")
        struct RejectedWithoutValue {
            let uploader: MealPhotoUploaderMock
            let photos: MealPhotos
            let engine: SyncEngine
            let meal: Meal

            init() async throws {
                uploader = .ok()
                photos = .fixture(uploader: uploader)
                let store = try SyncBoxMock<RecordCacheMock>.ok()
                engine = .fixture(
                    store: store,
                    transport: .sync(rejectedWriteIndexes: [0], currents: [0: .absent]),
                    mealPhotos: photos)
                _ = try await engine.apply(try await photos.capturingLunch(), in: .gmt)
                meal = try #require(store.cache.meals.values.first)
            }

            @Test("その食事のアプリの中の写真を消し、写真の送り残しを取り消すこと")
            func discardsPhotos() async throws {
                _ = try await engine.sync()

                let photoId = try #require(meal.photoIds.first)
                #expect(await photos.photoFile(mealId: meal.id, photoId: photoId) == nil)
                #expect(await photos.pendingUploadCount() == 0)
                #expect(uploader.cancelledMealIds == [meal.id])
            }
        }

        @Suite("この端末で食事を消したとき")
        struct DeletingOnThisDevice {
            let uploader: MealPhotoUploaderMock
            let photos: MealPhotos
            let engine: SyncEngine
            let meal: Meal
            let card: MealCard

            init() async throws {
                uploader = .ok()
                photos = .fixture(uploader: uploader)
                let store = try SyncBoxMock<RecordCacheMock>.ok()
                engine = .fixture(
                    store: store, transport: .error(URLError(.notConnectedToInternet)),
                    mealPhotos: photos)
                _ = try await engine.apply(try await photos.capturingLunch(), in: .gmt)
                meal = try #require(store.cache.meals.values.first)
                card = MealCard(meal: meal, status: nil, recordedOnThisDevice: true)
            }

            @Test("つながらなくても、その食事のアプリの中の写真を消し、写真の送り残しを取り消すこと")
            func discardsPhotos() async throws {
                _ = try await engine.apply(
                    .deleteMeal(card, deletedAt: SyncEngine.fixtureNow), in: .gmt)

                let photoId = try #require(meal.photoIds.first)
                #expect(await photos.photoFile(mealId: meal.id, photoId: photoId) == nil)
                #expect(await photos.pendingUploadCount() == 0)
                #expect(uploader.cancelledMealIds == [meal.id])
            }
        }
    }
}
