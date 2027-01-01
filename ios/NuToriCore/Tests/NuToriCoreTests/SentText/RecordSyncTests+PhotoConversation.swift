import Foundation
import NuToriAPI
import NuToriCore
import NuToriTestSupport
import Testing

extension RecordSyncTests {
    @Suite("文を添えずに送った写真を、サーバーが会話と読み分けるとき")
    struct PhotoConversationWithoutText {
        let device: RecordSyncDevice
        let photos: MealPhotos
        let original: Data

        init() async throws {
            let clock = SteppingClock()
            original = Data([0x0A, 0x0B])
            photos = .fixture()
            device = try RecordSyncDevice(
                clock: clock,
                server: .passing(
                    .init(
                        records: [], startedOn: RecordSyncDevice.startedOn,
                        answerPhotos: { _ in "メニューですね。" }),
                    clock: clock),
                goals: [try .maintaining()], mealPhotos: photos)
            _ = try await device.recordSync.perform(
                try await photos.capturingLunch([original]), in: .gmt)
            await device.reflection.finishedSyncs.reaches(1)
            await device.advance(by: .seconds(3), untilFinishedSyncs: 2)
            await device.advance(by: .seconds(3), untilFinishedSyncs: 3)
            let sentText = try #require(device.store.cache.sentTexts.values.first)
            _ = try await device.recordSync.perform(
                .recordPhotoConversationAsMeal(sentTextId: sentText.id), in: .gmt)
            await device.reflection.finishedSyncs.reaches(4)
        }

        @Test("食事として記録すると、食事が写真の吹き出しにつながり、吹き出しは写真も記録する操作も出さないこと")
        func joinsRecordedMeal() throws {
            let sentText = try #require(device.store.cache.sentTexts.values.first)
            let meal = try #require(device.store.cache.meals.values.first)
            let day = meal.day
            let timeline = Timeline.fixture(
                meals: [MealCard(meal: meal, status: .estimating, recordedOnThisDevice: false)],
                conversation: .init(
                    sentTexts: [sentText], statuses: [:], replies: [], streams: [:]),
                firstDay: day, today: day)

            let bubbles = timeline.days.flatMap(\.items).compactMap { item in
                if case .sentText(let bubble) = item { bubble } else { nil }
            }
            #expect(bubbles.map { $0.meals.map(\.meal.id) } == [[meal.id]])
            #expect(bubbles.map(\.offersMealRecording) == [false])
        }

        @Test("この端末で撮った写真を、取りに行き直さずに食事の写真として読めること")
        func keepsPhotoOnDevice() async throws {
            let meal = try #require(device.store.cache.meals.values.first)
            let photoId = try #require(meal.photoIds.first)

            let file = try #require(await photos.photoFile(mealId: meal.id, photoId: photoId))

            #expect(try Data(contentsOf: file) == original)
            #expect(await photos.holdsOriginals(ofMeal: meal.id))
        }
    }

    @Suite("返事を見守る要求がつながったままの文章があるときに、写真の食事を送ったとき")
    struct MealWhileReplyIsWatched {
        @Test("推定が届いたら、返事を待たずに、次の取得で食後のフィードバックを受け取ること")
        func followsFeedback() async throws {
            let clock = SteppingClock()
            let photos = MealPhotos.fixture()
            let device = try RecordSyncDevice(
                clock: clock,
                server: .passing(
                    .init(
                        records: [], startedOn: RecordSyncDevice.startedOn,
                        mealFeedback: "野菜がとれています。"),
                    clock: clock),
                goals: [try .maintaining()], mealPhotos: photos,
                watchReply: { _ in
                    try await Task.sleep(for: .seconds(60))
                    return .notReceived
                })
            _ = try await device.recordSync.perform(
                .sendText(TextDraft(text: "相談です")), in: .gmt)
            await device.reflection.finishedSyncs.reaches(1)
            _ = try await device.recordSync.perform(
                try await photos.capturingLunch(), in: .gmt)
            await device.reflection.finishedSyncs.reaches(2)

            await clock.reachesSleepers(2)
            await device.advance(by: .seconds(3), untilFinishedSyncs: 3)
            await clock.reachesSleepers(3)
            await device.advance(by: .seconds(3), untilFinishedSyncs: 4)

            #expect(
                device.store.cache.mealFeedbacks.values.map(\.body) == ["野菜がとれています。"])
        }
    }

    @Suite("写真に「どれがいい？」と添えて送り、サーバーが会話と読み分けるとき")
    struct PhotoConversation {
        let device: RecordSyncDevice
        let photos: MealPhotos
        let original: Data

        init() async throws {
            let clock = SteppingClock()
            original = Data([0x0A, 0x0B])
            photos = .fixture()
            device = try RecordSyncDevice(
                clock: clock,
                server: .passing(
                    .init(
                        records: [], startedOn: RecordSyncDevice.startedOn,
                        answerPhotos: { caption in
                            caption == "どれがいい？" ? "サラダがよさそうです。" : nil
                        }),
                    clock: clock),
                goals: [try .maintaining()], mealPhotos: photos)
            _ = try await device.recordSync.perform(
                try await photos.capturingLunch([original], typed: "どれがいい？"), in: .gmt)
            await device.reflection.finishedSyncs.reaches(1)
            await device.advance(by: .seconds(3), untilFinishedSyncs: 2)
            await device.advance(by: .seconds(3), untilFinishedSyncs: 3)
        }

        @Test("食事が消え、写真の付いた文章が残って、返事が届くまで取りに行くこと")
        func becomesConversation() throws {
            let sentText = try #require(device.store.cache.sentTexts.values.first)

            #expect(device.store.cache.meals.isEmpty)
            #expect(sentText.body == "どれがいい？")
            #expect(sentText.photoIds.count == 1)
            #expect(device.store.cache.aiUtterances.values.map(\.body) == ["サラダがよさそうです。"])
        }

        @Test("この端末で撮った写真を、取りに行き直さずに文章の写真として読めること")
        func keepsPhotoOnDevice() async throws {
            let sentText = try #require(device.store.cache.sentTexts.values.first)
            let photoId = try #require(sentText.photoIds.first)

            let file = try #require(
                await photos.photoFile(mealId: sentText.id, photoId: photoId))

            #expect(try Data(contentsOf: file) == original)
        }

        @Test("食事として記録すると、同じ写真と文の食事が1つできること")
        func recordsAsMeal() async throws {
            let sentText = try #require(device.store.cache.sentTexts.values.first)

            _ = try await device.recordSync.perform(
                .recordPhotoConversationAsMeal(sentTextId: sentText.id), in: .gmt)
            await device.reflection.finishedSyncs.reaches(4)

            let meal = try #require(device.store.cache.meals.values.first)
            #expect(meal.photoIds == sentText.photoIds)
            #expect(meal.sentTextId == sentText.id)
            #expect(device.store.cache.aiUtterances.count == 1)
            #expect(await photos.photoFile(mealId: meal.id, photoId: meal.photoIds[0]) != nil)
        }
    }
}

extension SteppingClock {
    fileprivate func reachesSleepers(_ count: Int) async {
        while sleeperCount < count {
            await Task.yield()
        }
    }
}
