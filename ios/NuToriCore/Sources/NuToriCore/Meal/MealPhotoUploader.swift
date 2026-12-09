public import Foundation
public import NuToriAPI

public protocol MealPhotoUploader: Sendable {
    func startUpload(_ upload: MealPhotoUpload, file: URL, request: MealPhotoUploadRequest) async

    func uploadsInFlight() async -> Set<MealPhotoUpload>

    func cancelUploads(ofMeal mealId: UUID) async

    func cancelAllUploads() async
}
