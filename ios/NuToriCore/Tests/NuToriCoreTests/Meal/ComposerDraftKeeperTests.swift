import Foundation
import NuToriCore
import Synchronization
import Testing

@MainActor
@Suite("入力欄の下書きの番", .timeLimit(.minutes(1)))
struct ComposerDraftKeeperTests {
    static let photo = MealPhotoOriginal(data: Data([0x01]), exif: .none)
    static let sentAt = Date(timeIntervalSince1970: 1_790_046_660)

    static func keeper(
        photos: MealPhotos, errorReporting: ErrorReportingSessionMock = .ok()
    ) -> ComposerDraftKeeper {
        ComposerDraftKeeper(
            photos: photos, isRecorded: { _ in false }, errorReporting: errorReporting,
            now: { .addedAt })
    }

    static func original(_ byte: UInt8) -> MealPhotoOriginal {
        MealPhotoOriginal(data: Data([byte]), exif: .none)
    }

    static func animate(_ change: () -> Void) {
        change()
    }

    @MainActor
    @Suite("撮って確かめているとき")
    struct Reviewing {
        let photos: MealPhotos
        let keeper: ComposerDraftKeeper

        init() async {
            photos = .fixture()
            keeper = ComposerDraftKeeperTests.keeper(photos: photos)
            keeper.edit { $0.text = "定食" }
            keeper.takePhoto { ComposerDraftKeeperTests.photo }
            while keeper.capture == .taking { await Task.yield() }
        }

        @Test("まだ入力欄には載せず、撮った写真を文と一緒に置き場に残すこと")
        func keepsOnDisk() async throws {
            #expect(!keeper.draft.hasPhotos)
            guard case .reviewing(let photo) = keeper.capture else {
                Issue.record("確かめる画面になっていない: \(keeper.capture)")
                return
            }
            let kept = try #require(await photos.draft())
            #expect(kept.photos == [photo])
            #expect(kept.text.text == "定食")
        }

        @Test("使うと、撮った写真として入力欄に載ってカメラに戻ること")
        func usesPhoto() {
            keeper.useReviewed()

            #expect(keeper.draft.photos.map(\.entry) == [.captured])
            #expect(keeper.usedPhotoCount == 1)
            #expect(keeper.capture == .live)
        }

        @Test("撮り直すと、写真を捨ててカメラに戻ること")
        func retakes() async {
            keeper.retake()
            await keeper.noteAppBackgrounded().value

            #expect(!keeper.draft.hasPhotos)
            #expect(await photos.draft() == nil)
        }

        @Test("アプリが裏に回ると、使ったことにすること")
        func usesOnBackground() async {
            await keeper.noteAppBackgrounded().value

            #expect(keeper.draft.photos.count == 1)
            #expect(await photos.draft() == keeper.draft)
        }

        @Test("カメラを閉じる操作のほかの理由でカメラが閉じても、使ったことにすること")
        func usesOnClosing() {
            keeper.cameraClosed()

            #expect(keeper.draft.photos.count == 1)
        }
    }

    @MainActor
    @Suite("シャッターを押して、写真を受け取る前に裏に回ったとき")
    struct BackgroundedWhileTaking {
        @Test("受け取ったら、使ったことにして置き場に残すこと")
        func usesOnArrival() async {
            let photos = MealPhotos.fixture()
            let keeper = ComposerDraftKeeperTests.keeper(photos: photos)
            let (shutter, open) = AsyncStream.makeStream(of: Void.self)
            keeper.takePhoto {
                for await _ in shutter { break }
                return ComposerDraftKeeperTests.photo
            }

            let unfinished = keeper.noteAppBackgrounded()
            open.yield()
            await unfinished.value
            await keeper.noteAppBackgrounded().value

            #expect(keeper.draft.photos.count == 1)
            #expect(await photos.draft() == keeper.draft)
        }
    }

    @MainActor
    @Suite("撮れなかったとき")
    struct Failed {
        struct NoPhoto: Error {}

        @Test("撮れなかったことを見せ、もう一度撮れること")
        func canRetry() async {
            let keeper = ComposerDraftKeeperTests.keeper(photos: .fixture())
            keeper.takePhoto { throw NoPhoto() }
            while keeper.capture == .taking { await Task.yield() }

            #expect(keeper.capture == .failed)
            #expect(keeper.canTakePhoto)
            #expect(!keeper.awaitsPhoto)
        }
    }

    @MainActor
    @Suite("ライブラリから2枚選んで、読み込んでいるとき")
    struct PickingPhotos {
        let photos: MealPhotos
        let keeper: ComposerDraftKeeper
        let loaded: AsyncStream<[MealPhotoOriginal]>.Continuation
        let picking: Task<Bool, Never>

        init() {
            photos = .fixture()
            keeper = ComposerDraftKeeperTests.keeper(photos: photos)
            keeper.edit { $0.text = "定食" }
            let (originals, loaded) = AsyncStream.makeStream(of: [MealPhotoOriginal].self)
            self.loaded = loaded
            picking = keeper.pickPhotos(count: 2) {
                for await loaded in originals { return loaded }
                return []
            }
        }

        @Test("選んだ枚数を残りの枚数から引き、写真を待っていることにして、送れなくすること")
        func reservesPlaces() {
            #expect(keeper.loadingPhotoCount == 2)
            #expect(keeper.remainingPhotoCount == 8)
            #expect(keeper.awaitsPhoto)
            #expect(!keeper.canSend)
            #expect(!keeper.draft.hasPhotos)
        }

        @Test("読めたら、選んだ順に、選んだ写真として載せ、文と一緒に置き場に残すこと")
        func lands() async throws {
            loaded.yield([
                ComposerDraftKeeperTests.original(1), ComposerDraftKeeperTests.original(2),
            ])

            #expect(await picking.value)

            let draft = keeper.draft
            #expect(draft.photos.map(\.entry) == [.picked, .picked])
            var kept: [Data] = []
            for photo in draft.photos {
                kept.append(
                    try Data(contentsOf: try #require(await keeper.photoFile(id: photo.id))))
            }
            #expect(kept == [Data([1]), Data([2])])
            #expect(await photos.draft() == draft)
            #expect(keeper.loadingPhotoCount == 0)
            #expect(keeper.remainingPhotoCount == 8)
            #expect(keeper.canSend)
        }

        @Test("読めない写真は載せず、空けていた枚数を戻すこと")
        func skipsUnreadable() async {
            loaded.yield([ComposerDraftKeeperTests.original(1)])

            #expect(await picking.value)

            #expect(keeper.draft.photos.count == 1)
            #expect(keeper.remainingPhotoCount == 9)
        }

        @Test("1枚も読めなければ、何も載せずに、載らなかったと返すこと")
        func landsNothing() async {
            loaded.yield([])

            #expect(await !picking.value)

            #expect(!keeper.draft.hasPhotos)
            #expect(keeper.canSend)
        }

        @Test("アプリが裏に回ったら、読み終えて置き場に残すまで待つこと")
        func waitsInBackground() async {
            let unfinished = keeper.noteAppBackgrounded()
            loaded.yield([ComposerDraftKeeperTests.original(1)])
            await unfinished.value

            #expect(keeper.draft.photos.count == 1)
            #expect(await photos.draft() == keeper.draft)
        }

        @Test("読み込んでいるあいだに撮った写真も、選んだ写真も、置き場に残すこと")
        func keepsPhotoTakenWhileLoading() async throws {
            keeper.takePhoto { ComposerDraftKeeperTests.original(3) }
            loaded.yield([
                ComposerDraftKeeperTests.original(1), ComposerDraftKeeperTests.original(2),
            ])
            _ = await picking.value
            while keeper.capture == .taking { await Task.yield() }
            keeper.useReviewed()
            await keeper.noteAppBackgrounded().value

            #expect(keeper.draft.photos.count == 3)
            #expect(await photos.draft() == keeper.draft)
        }

        @Test("続けて選んだ写真が先に読めても、選んだ順に載せること")
        func landsInPickedOrder() async throws {
            let later = keeper.pickPhotos(count: 1) { [ComposerDraftKeeperTests.original(3)] }
            #expect(keeper.loadingPhotoCount == 3)
            loaded.yield([ComposerDraftKeeperTests.original(1)])
            _ = await later.value

            var kept: [Data] = []
            for photo in keeper.draft.photos {
                kept.append(
                    try Data(contentsOf: try #require(await keeper.photoFile(id: photo.id))))
            }
            #expect(kept == [Data([1]), Data([3])])
        }
    }

    @MainActor
    @Suite("選んだ写真を、下書きの置き場に書けなかったとき")
    struct PickedPhotosUnsaved {
        @Test("載せずに、置けなかったことを知らせること")
        func landsNothing() async throws {
            let folders = MealPhotos.Folders.temporary()
            try FileManager.default.createDirectory(
                at: folders.drafts.deletingLastPathComponent(), withIntermediateDirectories: true)
            try Data().write(to: folders.drafts)
            let errorReporting = ErrorReportingSessionMock.ok()
            let keeper = ComposerDraftKeeperTests.keeper(
                photos: .fixture(folders: folders), errorReporting: errorReporting)

            let landed = await keeper.pickPhotos(count: 1) {
                [ComposerDraftKeeperTests.original(1)]
            }.value

            #expect(!landed)
            #expect(!keeper.draft.hasPhotos)
            #expect(keeper.loadingPhotoCount == 0)
            #expect(errorReporting.reported == [.composerDraftSave])
        }
    }

    @MainActor
    @Suite("写真を9枚選んで載せたとき")
    struct NinePhotos {
        let keeper: ComposerDraftKeeper

        init() async {
            keeper = ComposerDraftKeeperTests.keeper(photos: .fixture())
            _ = await keeper.pickPhotos(count: 9) {
                (1...9).map { ComposerDraftKeeperTests.original($0) }
            }.value
        }

        @Test("あと1枚だけ足せること")
        func leavesOnePlace() {
            #expect(keeper.remainingPhotoCount == 1)
            #expect(keeper.canAddPhoto)
        }

        @Test("撮って確かめている写真も数えて、もう足せないこと")
        func countsReviewedPhoto() async {
            keeper.takePhoto { ComposerDraftKeeperTests.photo }
            #expect(!keeper.canAddPhoto)
            while keeper.capture == .taking { await Task.yield() }
            #expect(!keeper.canAddPhoto)
            keeper.useReviewed()

            #expect(!keeper.canAddPhoto)
            #expect(!keeper.canTakePhoto)
        }

        @Test("外すと、また足せること")
        func canAddAfterRemoving() {
            keeper.removePhoto(id: keeper.draft.photos[0].id)

            #expect(keeper.remainingPhotoCount == 2)
        }
    }

    @MainActor
    @Suite("写真を載せて文を添えたとき")
    struct Sending {
        let photos: MealPhotos
        let keeper: ComposerDraftKeeper

        init() async {
            photos = .fixture()
            keeper = ComposerDraftKeeperTests.keeper(photos: photos)
            keeper.takePhoto { ComposerDraftKeeperTests.photo }
            while keeper.capture == .taking { await Task.yield() }
            keeper.useReviewed()
            keeper.edit { $0.text = "ご飯は半分残した" }
        }

        private func send(_ outcome: UserEdit.Outcome, whileSending: () -> Void = {}) async
            -> [UserEdit]
        {
            var edits: [UserEdit] = []
            await keeper.send(
                at: ComposerDraftKeeperTests.sentAt, animating: ComposerDraftKeeperTests.animate
            ) { edit in
                edits.append(edit)
                whileSending()
                return outcome
            }
            await keeper.noteAppBackgrounded().value
            return edits
        }

        @Test("書けたら、食事を1件記録して、入力欄と置き場を空にすること")
        func recordsMeal() async {
            let sent = keeper.draft

            let edits = await send(.written(recordCount: 1))

            guard case .recordPhotoMeals(let recorded, let sentAt)? = edits.first else {
                Issue.record("食事の記録になっていない: \(edits)")
                return
            }
            #expect(edits.count == 1)
            #expect(recorded == sent)
            #expect(sentAt == ComposerDraftKeeperTests.sentAt)
            #expect(keeper.draft.isBlank)
            #expect(keeper.draft.mealId != sent.mealId)
            #expect(await photos.draft() == nil)
        }

        @Test("書けなかったら、写真と文を残し、もう一度送れること")
        func keepsUnwritten() async {
            let sent = keeper.draft

            _ = await send(.unwritten)

            #expect(keeper.draft == sent)
            #expect(await photos.draft() == sent)
            #expect(!keeper.isSending)
        }

        @Test("送っているあいだに選んだ写真は、送る下書きと一緒に消えないよう、載せないこと")
        func refusesPhotosWhileSending() async {
            var landing: Task<Bool, Never>?
            _ = await send(.unwritten) {
                landing = keeper.pickPhotos(count: 1) { [ComposerDraftKeeperTests.original(2)] }
            }

            #expect(await landing?.value == false)
            #expect(keeper.draft.photos.count == 1)
            #expect(keeper.loadingPhotoCount == 0)
        }

        @Test("送っているあいだに書き換えた文は、次の下書きに残すこと")
        func keepsTextTypedWhileSending() async {
            _ = await send(.written(recordCount: 1)) {
                keeper.edit { $0.text = "夜は外食" }
            }

            #expect(keeper.draft.text.text == "夜は外食")
            #expect(!keeper.draft.hasPhotos)
        }

        @Test("送っているあいだに書き足した文は、書き足した分だけを残すこと")
        func keepsOnlyAppendedText() async {
            _ = await send(.written(recordCount: 1)) {
                keeper.edit { $0.text += "夜は外食" }
            }

            #expect(keeper.draft.text.text == "夜は外食")
        }
    }

    @MainActor
    @Suite("写真を載せずに文を書いたとき")
    struct SendingText {
        @Test("今までどおり文章として送り、入力欄を空にすること")
        func sendsText() async {
            let keeper = ComposerDraftKeeperTests.keeper(photos: .fixture())
            keeper.edit { $0.text = "昼は親子丼" }

            var sentTexts: [String] = []
            await keeper.send(
                at: ComposerDraftKeeperTests.sentAt, animating: ComposerDraftKeeperTests.animate
            ) { edit in
                if case .sendText(let draft) = edit { sentTexts.append(draft.text) }
                return .written(recordCount: 1)
            }

            #expect(sentTexts == ["昼は親子丼"])
            #expect(keeper.draft.isBlank)
        }
    }

    @MainActor
    @Suite("いつもの料理を候補から載せたとき")
    struct SendingUsualDishes {
        let photos: MealPhotos
        let keeper: ComposerDraftKeeper
        let candidates: [UsualDishCandidate]

        init() async throws {
            photos = .fixture()
            keeper = ComposerDraftKeeperTests.keeper(photos: photos)
            candidates = try UsualDishCandidate.named(["プロテイン", "バナナ", "鮭のおにぎり"])
            await keeper.attach(candidates[1], animating: ComposerDraftKeeperTests.animate)
            keeper.edit { $0.text = "ぷろ" }
            await keeper.attach(candidates[0], animating: ComposerDraftKeeperTests.animate)
        }

        private enum Sent: Equatable {
            case usualDishes(UsualDishSelection, Date)
            case photos([UUID], caption: String?)
            case text(String)

            init?(_ edit: UserEdit) {
                if case .recordUsualDishMeal(let selection, let recordedAt) = edit {
                    self = .usualDishes(selection, recordedAt)
                } else if case .recordPhotoMeals(let draft, _) = edit {
                    self = .photos(draft.photos.map(\.id), caption: draft.caption)
                } else if case .sendText(let draft) = edit {
                    self = .text(draft.text)
                } else {
                    return nil
                }
            }
        }

        private var bothDishes: Sent {
            .usualDishes(
                UsualDishSelection(candidates: [candidates[0], candidates[1]], filtered: true),
                ComposerDraftKeeperTests.sentAt)
        }

        private func takePhoto() async throws -> UUID {
            keeper.takePhoto { ComposerDraftKeeperTests.photo }
            while keeper.capture == .taking { await Task.yield() }
            keeper.useReviewed()
            return try #require(keeper.draft.photos.first?.id)
        }

        private func send(
            failing failed: Sent? = nil,
            during: (Sent) async -> Void = { _ in }
        ) async -> [Sent?] {
            var sent: [Sent?] = []
            await keeper.send(
                at: ComposerDraftKeeperTests.sentAt, animating: ComposerDraftKeeperTests.animate
            ) { edit in
                let part = Sent(edit)
                sent.append(part)
                guard let part else { return .unwritten }
                await during(part)
                return part == failed ? .unwritten : .written(recordCount: 1)
            }
            await keeper.noteAppBackgrounded().value
            return sent
        }

        @Test("絞るために打った文字を消し、端末には保存しないこと")
        func attaches() async {
            #expect(
                keeper.draft.dishes == [
                    .usualDish(candidates[1], filtered: false),
                    .usualDish(candidates[0], filtered: true),
                ])
            #expect(keeper.draft.text == .empty)
            #expect(await photos.draft() == nil)
        }

        @Test("送った時刻の1つの食事として記録し、入力欄を空にすること")
        func recordsOneMeal() async {
            let sent = await send()

            #expect(sent == [bothDishes])
            #expect(keeper.draft.isBlank)
            #expect(!keeper.isSending)
        }

        @Test("書いた記録と2回数えられないよう、送っているあいだは送るのを待つ料理が無いこと")
        func awaitsNoDishWhileSending() async {
            #expect(keeper.dishesAwaitingSend == [candidates[1].contents, candidates[0].contents])
            var whileSending: [DishContents]?

            _ = await send { _ in whileSending = keeper.dishesAwaitingSend }

            #expect(whileSending == [])
        }

        @Test("絞ってから載せた料理を外して送ると、絞っていないと添えること")
        func forgetsFilterOfRemovedDish() async {
            keeper.removeDish(id: candidates[0].dish.id)

            #expect(
                await send() == [
                    .usualDishes(
                        UsualDishSelection(candidates: [candidates[1]], filtered: false),
                        ComposerDraftKeeperTests.sentAt)
                ])
        }

        @Test("過去の食事と同じものも載せて送ると、その料理も合わせた1つの食事として記録すること")
        func recordsRepeatedDishesTogether() async throws {
            let card = try MealCard.fixture(status: .estimated, nutrients: [.energyKcal: 100])
            let mealRepeat = try #require(MealRepeat(of: card))
            keeper.attach(mealRepeat)

            #expect(
                await send() == [
                    .usualDishes(
                        UsualDishSelection(
                            candidates: [candidates[0], candidates[1]], filtered: true,
                            repeated: mealRepeat.dishes),
                        ComposerDraftKeeperTests.sentAt)
                ])
            #expect(keeper.draft.isBlank)
        }

        @Test("文も書いてあれば、料理の食事のあとに文章として送ること")
        func sendsTextAfterMeal() async {
            keeper.edit { $0.text = "おいしかった" }

            #expect(await send() == [bothDishes, .text("おいしかった")])
            #expect(keeper.draft.isBlank)
        }

        @Test("写真も載せていれば、料理の食事と、文を添えた写真の食事を分けて記録すること")
        func recordsPhotoMealSeparately() async throws {
            let photoId = try await takePhoto()
            keeper.edit { $0.text = "ご飯は大盛り" }

            #expect(await send() == [bothDishes, .photos([photoId], caption: "ご飯は大盛り")])
            #expect(keeper.draft.isBlank)
            #expect(await photos.draft() == nil)
        }

        @Test("料理を書けなかったら、続きを送らずに全部を残し、送り直すと1回ずつ記録すること")
        func keepsAllWhenDishesUnwritten() async {
            keeper.edit { $0.text = "おいしかった" }
            let before = keeper.draft

            #expect(await send(failing: bothDishes) == [bothDishes])
            #expect(keeper.draft == before)
            #expect(await send() == [bothDishes, .text("おいしかった")])
        }

        @Test("料理だけを書けたら、料理を外して文を残し、送り直しても料理を記録しないこと")
        func keepsTextWhenOnlyDishesWritten() async {
            keeper.edit { $0.text = "おいしかった" }

            _ = await send(failing: .text("おいしかった"))
            #expect(keeper.draft.dishes.isEmpty)
            #expect(keeper.draft.text.text == "おいしかった")
            #expect(await send() == [.text("おいしかった")])
        }

        @Test("料理だけを書けたら、料理を外して写真と文を残し、送り直しても料理を記録しないこと")
        func keepsPhotoWhenOnlyDishesWritten() async throws {
            let photoId = try await takePhoto()
            keeper.edit { $0.text = "ご飯は大盛り" }
            let photoMeal = Sent.photos([photoId], caption: "ご飯は大盛り")

            _ = await send(failing: photoMeal)
            #expect(keeper.draft.dishes.isEmpty)
            #expect(await photos.draft() == keeper.draft)
            #expect(await send() == [photoMeal])
        }

        @Test("料理を記録しているあいだに候補や「同じものを記録」を押しても外しても、載せた料理と書いた文が変わらないこと")
        func ignoresChangesWhileSending() async throws {
            let card = try MealCard.fixture(status: .estimated, nutrients: [.energyKcal: 100])
            let mealRepeat = try #require(MealRepeat(of: card))
            keeper.edit { $0.text = "おいしかった" }
            let before = keeper.draft

            _ = await send(failing: bothDishes) { _ in
                await keeper.attach(candidates[2], animating: ComposerDraftKeeperTests.animate)
                keeper.attach(mealRepeat)
                keeper.removeDish(id: candidates[0].dish.id)
            }

            #expect(keeper.draft == before)
        }

        @Test("料理を記録しているあいだに打った文は、送らずに残すこと")
        func keepsTextTypedWhileSending() async {
            let sent = await send { _ in keeper.edit { $0.text = "ば" } }

            #expect(sent == [bothDishes])
            #expect(keeper.draft.text.text == "ば")
            #expect(keeper.draft.dishes.isEmpty)
        }

        @Test("文を送っているあいだに書き足した文は、書き足した分だけを残すこと")
        func keepsOnlyAppendedText() async {
            keeper.edit { $0.text = "おいしかった" }

            let sent = await send { part in
                if part == bothDishes { keeper.edit { $0.text += "また作る" } }
            }

            #expect(sent == [bothDishes, .text("おいしかった")])
            #expect(keeper.draft.text.text == "また作る")
        }
    }
}
