import Foundation
import NuToriAPI
import NuToriCore
import NuToriTestSupport
import Testing

extension RecordSyncTests {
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
