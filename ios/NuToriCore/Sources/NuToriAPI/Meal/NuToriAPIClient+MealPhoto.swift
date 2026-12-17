public import Foundation
import OpenAPIRuntime

extension NuToriAPIClient {
    public func fetchMealPhoto(id photoId: UUID) async throws -> FetchMealPhotoResult {
        let output = try await client.getMealPhoto(path: .init(photoId: photoId.canonicalString))
        switch output {
        case .ok(let ok):
            let maximumPhotoBytes = 3 * 1024 * 1024
            return .photo(try await Data(collecting: try ok.body.jpeg, upTo: maximumPhotoBytes))
        case .notFound:
            return .notFound
        case .unauthorized:
            return .sessionExpired
        case .tooManyRequests:
            return .rateLimited
        case .undocumented(let statusCode, _):
            throw UndocumentedStatusError(statusCode: statusCode)
        }
    }

    public func mealPhotoUploadRequest(photoId: UUID) async -> MealPhotoUploadRequest {
        var headerFields = [
            "Content-Type": "image/jpeg", AppBuildMiddleware.headerName: String(appBuildGate.build),
        ]
        if let token = await sessionToken() {
            headerFields["Authorization"] = "Bearer \(token)"
        }
        return MealPhotoUploadRequest(
            url: serverURL.appending(path: "v1/meal-photos/\(photoId.canonicalString)"),
            method: "PUT",
            headerFields: headerFields
        )
    }

    public func receiveMealPhotoUploadResponse(statusCode: Int) async {
        await appBuildGate.receive(statusCode: statusCode)
    }

    public enum FetchMealPhotoResult: Sendable, Equatable {
        case photo(Data)
        case notFound
        case sessionExpired
        case rateLimited
    }
}
