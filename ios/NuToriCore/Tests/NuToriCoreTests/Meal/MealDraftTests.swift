import Foundation
import NuToriCore
import Testing

@Suite("写真を食事に分ける決め方")
struct MealDraftTests {
    static let sentAt = Date(timeIntervalSince1970: 1_790_737_200)

    static func meals(from photos: [ComposerDraft.Photo]) throws -> [MealDraft] {
        MealDraft.meals(
            from: photos, sentAt: sentAt,
            deviceTimeZone: try #require(TimeZone(identifier: "Asia/Tokyo")))
    }

    @Suite("撮影時刻の差が 30 分以内の写真だけのとき")
    struct WithinThirtyMinutes {
        let photos: [ComposerDraft.Photo]
        let meals: [MealDraft]

        init() throws {
            photos = [
                .taken(at: 10, 55, entry: .picked),
                .taken(at: 10, 0, entry: .captured),
                .taken(at: 10, 30, entry: .picked),
            ]
            meals = try MealDraftTests.meals(from: photos)
        }

        @Test("撮った写真と選んだ写真を1つの食事にまとめ、撮影時刻の順に並べること")
        func groupsIntoOneMealInTakenOrder() {
            #expect(meals.map(\.photoIds) == [[photos[1].id, photos[2].id, photos[0].id]])
        }

        @Test("入口を、いちばん早い写真の入口にすること")
        func entryIsEarliestPhoto() {
            #expect(meals.first?.entry == .captured)
        }

        @Test("食事の時刻をいちばん早い写真の時刻にすること")
        func eatenAtIsEarliestPhoto() throws {
            #expect(
                meals.first?.eatenAt == (try Date("2026-09-22T10:00:00+09:00", strategy: .iso8601)))
        }
    }

    @Suite("隣との差が 30 分を超えるとき")
    struct OverThirtyMinutes {
        let photos: [ComposerDraft.Photo]
        let meals: [MealDraft]

        init() throws {
            photos = [
                .taken(at: 10, 40, entry: .captured),
                .taken(at: 10, 30, 1, entry: .picked),
                .taken(at: 10, 0, entry: .captured),
            ]
            meals = try MealDraftTests.meals(from: photos)
        }

        @Test("別の食事に分け、食事を時刻の順に並べること")
        func splitsIntoMeals() {
            #expect(meals.map(\.photoIds) == [[photos[2].id], [photos[1].id, photos[0].id]])
        }

        @Test("入口を、食事ごとにいちばん早い写真の入口にすること")
        func entryIsEarliestPhotoOfEachMeal() {
            #expect(meals.map(\.entry) == [.captured, .picked])
        }

        @Test("送った時刻と端末の IANA 名を、どの食事でも同じにすること")
        func sharesSentAtAndTimeZone() {
            #expect(meals.map(\.sentAt) == [MealDraftTests.sentAt, MealDraftTests.sentAt])
            #expect(meals.map(\.sentTimeZone.identifier) == ["Asia/Tokyo", "Asia/Tokyo"])
        }
    }

    @Suite("タイムゾーンが違う写真が混じるとき")
    struct MixedOffsets {
        @Test("時計の時刻でなく絶対時刻で比べること")
        func comparesAbsoluteInstants() throws {
            let photos: [ComposerDraft.Photo] = [
                .taken(at: 10, 0, utcOffsetSeconds: 9 * 3600),
                .taken(at: 10, 10, utcOffsetSeconds: 0),
            ]

            #expect(try MealDraftTests.meals(from: photos).count == 2)
        }

        @Test("食事の時差を、いちばん早い写真の時差にすること")
        func usesEarliestPhotoOffset() throws {
            let later = ComposerDraft.Photo.taken(at: 19, 10, utcOffsetSeconds: 9 * 3600)
            let earliest = ComposerDraft.Photo.taken(at: 5, 0, utcOffsetSeconds: -5 * 3600)

            let meals = try MealDraftTests.meals(from: [later, earliest])

            #expect(meals.map(\.eatenUtcOffsetSeconds) == [-5 * 3600])
        }
    }

    @Suite("近い写真が5枚以上あるとき")
    struct FiveOrMoreClose {
        @Test("5枚は、時刻の順に4枚と1枚の食事に分けること")
        func splitsFiveIntoFourAndOne() throws {
            let photos = (0..<5).map { ComposerDraft.Photo.taken(at: 12, $0) }

            #expect(
                try MealDraftTests.meals(from: photos).map(\.photoIds)
                    == [photos[0..<4].map(\.id), [photos[4].id]])
        }

        @Test("4枚は、分けずに1つの食事にすること")
        func keepsFourTogether() throws {
            let photos = (0..<4).map { ComposerDraft.Photo.taken(at: 12, $0) }

            #expect(try MealDraftTests.meals(from: photos).count == 1)
        }

        @Test("10枚は、4枚と4枚と2枚の食事に分け、あとの食事の時刻をその食事のいちばん早い写真にすること")
        func splitsTenIntoFourFourTwo() throws {
            let photos = (0..<10).map { ComposerDraft.Photo.taken(at: 12, $0) }

            let meals = try MealDraftTests.meals(from: photos)

            #expect(meals.map(\.photoIds.count) == [4, 4, 2])
            #expect(
                meals.map(\.eatenAt) == [
                    try Date("2026-09-22T12:00:00+09:00", strategy: .iso8601),
                    try Date("2026-09-22T12:04:00+09:00", strategy: .iso8601),
                    try Date("2026-09-22T12:08:00+09:00", strategy: .iso8601),
                ])
        }
    }

    @Suite("撮影時刻を読めない写真があるとき")
    struct WithoutTakenTime {
        @Test("送った時刻に端末のタイムゾーンで撮ったものとして、ほかの写真と分けること")
        func treatsAsTakenWhenSent() throws {
            let unreadable = ComposerDraft.Photo(id: UUID(), exif: .none, entry: .picked)
            let earlier = ComposerDraft.Photo.taken(at: 10, 0)

            let meals = try MealDraftTests.meals(from: [unreadable, earlier])

            #expect(meals.map(\.photoIds) == [[earlier.id], [unreadable.id]])
            #expect(meals.last?.eatenAt == MealDraftTests.sentAt)
            #expect(meals.last?.eatenUtcOffsetSeconds == 9 * 3600)
        }
    }

    @Suite("写真が無いとき")
    struct NoPhotos {
        @Test("食事を作らないこと")
        func makesNoMeals() throws {
            #expect(try MealDraftTests.meals(from: []).isEmpty)
        }
    }
}
