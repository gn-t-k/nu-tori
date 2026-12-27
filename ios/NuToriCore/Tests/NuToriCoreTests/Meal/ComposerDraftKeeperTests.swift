import Foundation
import NuToriCore
import Synchronization
import Testing

@MainActor
@Suite("入力欄の下書きの番", .timeLimit(.minutes(1)))
struct ComposerDraftKeeperTests {
    static let photo = MealPhotoOriginal(data: Data([0x01]), exif: .none)
    static let sentAt = Date(timeIntervalSince1970: 1_790_046_660)

    static func keeper(photos: MealPhotos) -> ComposerDraftKeeper {
        ComposerDraftKeeper(
            photos: photos, isRecorded: { _ in false },
            errorReporting: ErrorReportingSessionMock.ok()
        )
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
            #expect(!keeper.draft.isMeal)
            guard case .reviewing(let photo) = keeper.capture else {
                Issue.record("確かめる画面になっていない: \(keeper.capture)")
                return
            }
            let kept = try #require(await photos.draft())
            #expect(kept.photos == [photo])
            #expect(kept.text.text == "定食")
        }

        @Test("使うと、入力欄に載ってカメラに戻ること")
        func usesPhoto() {
            keeper.useReviewed()

            #expect(keeper.draft.photos.count == 1)
            #expect(keeper.usedPhotoCount == 1)
            #expect(keeper.capture == .live)
        }

        @Test("撮り直すと、写真を捨ててカメラに戻ること")
        func retakes() async {
            keeper.retake()
            await keeper.noteAppBackgrounded().value

            #expect(!keeper.draft.isMeal)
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

            guard case .recordCapturedMeal(let recorded, let sentAt)? = edits.first else {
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

        @Test("送っているあいだに書き足した文は、次の下書きに残すこと")
        func keepsTextTypedWhileSending() async {
            _ = await send(.written(recordCount: 1)) {
                keeper.edit { $0.text = "夜は外食" }
            }

            #expect(keeper.draft.text.text == "夜は外食")
            #expect(!keeper.draft.isMeal)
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
}
