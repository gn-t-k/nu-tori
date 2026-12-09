public enum MealPhotoUploadResult: Sendable {
    case responded(statusCode: Int)
    case failed(any Error)
}
