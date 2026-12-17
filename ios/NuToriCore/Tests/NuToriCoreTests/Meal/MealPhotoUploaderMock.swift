import Foundation
import NuToriAPI
import NuToriCore

final class MealPhotoUploaderMock: MealPhotoUploader, @unchecked Sendable {
    struct Started: Equatable {
        let upload: MealPhotoUpload
        let file: URL
        let request: MealPhotoUploadRequest
    }

    private(set) var started: [Started] = []
    private(set) var cancelledMealIds: [UUID] = []
    private(set) var cancelAllCount = 0
    private(set) var inFlight: Set<MealPhotoUpload> = []

    static func ok() -> MealPhotoUploaderMock {
        MealPhotoUploaderMock()
    }

    /// App スイッチャーで閉じたときのように、送っている途中の送信がすべて無くなる
    func dropAllInFlight() {
        inFlight = []
    }

    func finish(_ upload: MealPhotoUpload) {
        inFlight.remove(upload)
    }

    func startUpload(_ upload: MealPhotoUpload, file: URL, request: MealPhotoUploadRequest) async {
        started.append(Started(upload: upload, file: file, request: request))
        inFlight.insert(upload)
    }

    func uploadsInFlight() async -> Set<MealPhotoUpload> {
        inFlight
    }

    func cancelUploads(ofMeal mealId: UUID) async {
        cancelledMealIds.append(mealId)
        inFlight = inFlight.filter { $0.mealId != mealId }
    }

    func cancelAllUploads() async {
        cancelAllCount += 1
        inFlight = []
    }

    private init() {}
}
