import Foundation
import NuToriCore
import Testing

@Suite("写真の付いた会話の吹き出し")
struct SentTextBubbleTests {
    let photoIds = [UUID(), UUID(), UUID()]
    let sentText: SentText

    init() {
        sentText = SentText(
            id: UUID(), body: "どれがいい？", sentAt: Date(timeIntervalSince1970: 1_790_046_660),
            timeZone: .gmt, photoIds: photoIds)
    }

    @Test("食事になっていなければ、写真と、食事として記録する操作を出すこと")
    func offersRecording() {
        let bubble = SentTextBubble(
            sentText: sentText, meals: [], replyLine: nil, rejectedLine: nil)

        #expect(bubble.photos == .pair(photoIds[0], photoIds[1], remaining: 1))
        #expect(bubble.offersMealRecording)
    }

    @Test("食事として記録したあとは、写真を食事のカードに任せ、記録する操作を出さないこと")
    func leavesPhotosToMeal() throws {
        let meal = MealCard(
            meal: try .fixture(
                eatenAt: "2026-09-22T12:10:00+09:00", sentAt: "2026-09-22T12:11:00+09:00",
                entry: .picked(sentTextId: sentText.id), photoIds: photoIds),
            status: .estimating, recordedOnThisDevice: false)
        let bubble = SentTextBubble(
            sentText: sentText, meals: [meal], replyLine: nil, rejectedLine: nil)

        #expect(bubble.photos == .none)
        #expect(!bubble.offersMealRecording)
        #expect(!bubble.offersConversationResend)
    }

    @Test("一部の写真だけが食事になっていれば、残りの写真と、食事として記録する操作を出すこと")
    func showsUnrecordedPhotos() throws {
        let meal = MealCard(
            meal: try .fixture(
                eatenAt: "2026-09-22T12:10:00+09:00", sentAt: "2026-09-22T12:11:00+09:00",
                entry: .picked(sentTextId: sentText.id), photoIds: [photoIds[0], photoIds[1]]),
            status: .estimating, recordedOnThisDevice: false)
        let bubble = SentTextBubble(
            sentText: sentText, meals: [meal], replyLine: nil, rejectedLine: nil)

        #expect(bubble.photos == .single(photoIds[2]))
        #expect(bubble.offersMealRecording)
    }

    @Test("写真の無い文章には、食事として記録する操作を出さないこと")
    func offersNothingWithoutPhotos() {
        let bubble = SentTextBubble(
            sentText: SentText(
                id: UUID(), body: "こんにちは", sentAt: sentText.sentAt, timeZone: .gmt),
            meals: [], replyLine: nil, rejectedLine: nil)

        #expect(!bubble.offersMealRecording)
    }
}
