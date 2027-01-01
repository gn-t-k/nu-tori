public import Foundation
public import NuToriAPI

public actor MealPhotos: BackgroundTransferStore {
    public init(
        folders: Folders,
        uploader: any MealPhotoUploader,
        downscale: @escaping @Sendable (Data) throws -> Data,
        client: NuToriAPIClient,
        errorReporting: any ErrorReportingSession
    ) {
        self.folders = folders
        self.uploader = uploader
        self.downscale = downscale
        self.client = client
        self.errorReporting = errorReporting
    }

    public struct Folders: Sendable {
        public let originals: URL
        public let uploads: URL
        public let fetched: URL
        public let drafts: URL

        public init(originals: URL, uploads: URL, fetched: URL, drafts: URL) {
            self.originals = originals
            self.uploads = uploads
            self.fetched = fetched
            self.drafts = drafts
        }
    }

    public struct MissingOriginalError: Error, Equatable {
        public let photoId: UUID
    }

    public func keep(_ originals: [UUID: Data], of meal: Meal) async throws {
        let photos = try meal.photoIds.map { photoId in
            guard let original = originals[photoId] else {
                throw MissingOriginalError(photoId: photoId)
            }
            return (photoId: photoId, original: original)
        }
        do {
            for photo in photos {
                let upload = MealPhotoUpload(mealId: meal.id, photoId: photo.photoId)
                try write(photo.original, to: originalFile(of: upload))
                try write(try downscale(photo.original), to: uploadFile(of: upload))
            }
        } catch {
            removeFolders(ofMeal: meal.id)
            throw error
        }
        for photoId in meal.photoIds {
            await startUpload(MealPhotoUpload(mealId: meal.id, photoId: photoId))
        }
    }

    public func holdsOriginals(ofMeal mealId: UUID) -> Bool {
        Self.exists(folders.originals.appending(path: mealId.uuidString))
    }

    public func pendingUploadCount() -> Int {
        pendingUploads().count
    }

    public func isUploading() async -> Bool {
        !(await uploader.uploadsInFlight()).isEmpty
    }

    public func discardPhotos(ofMeal mealId: UUID) async {
        discardedMealIds.insert(mealId)
        await uploader.cancelUploads(ofMeal: mealId)
        removeFolders(ofMeal: mealId)
    }

    public func carry(toOwners photoIdsByOwnerId: [UUID: [UUID]]) {
        let missing = photoIdsByOwnerId.flatMap { ownerId, photoIds in
            photoIds.map { MealPhotoUpload(mealId: ownerId, photoId: $0) }
        }.filter { photo in
            ![originalFile(of: photo), fetchedFile(of: photo)].contains(where: Self.exists)
        }
        guard !missing.isEmpty else { return }
        let originals = Self.filesByPhotoId(in: folders.originals)
        let fetched = Self.filesByPhotoId(in: folders.fetched)
        for photo in missing {
            if let held = originals[photo.photoId], let data = try? Data(contentsOf: held) {
                try? write(data, to: originalFile(of: photo))
            } else if let held = fetched[photo.photoId], let data = try? Data(contentsOf: held) {
                try? write(data, to: fetchedFile(of: photo))
            }
        }
    }

    public func resendPendingUploads() async {
        let inFlight = await uploader.uploadsInFlight()
        for upload in pendingUploads() where !inFlight.contains(upload) {
            await startUpload(upload)
        }
    }

    public func finishUpload(_ upload: MealPhotoUpload, with result: MealPhotoUploadResult) async
        -> Bool
    {
        if case .responded(let statusCode) = result {
            await client.receiveMealPhotoUploadResponse(statusCode: statusCode)
        }
        await reportFailure(of: result)
        switch UploadOutcome(result) {
        case .delivered:
            try? FileManager.default.removeItem(at: uploadFile(of: upload))
            return pendingUploads().allSatisfy { $0.mealId != upload.mealId }
        case .abandoned:
            try? FileManager.default.removeItem(at: uploadFile(of: upload))
            return false
        case .retryLater:
            return false
        }
    }

    public func photoFile(mealId: UUID, photoId: UUID) async -> URL? {
        let upload = MealPhotoUpload(mealId: mealId, photoId: photoId)
        let original = originalFile(of: upload)
        if Self.exists(original) {
            return original
        }
        let fetched = fetchedFile(of: upload)
        if Self.exists(fetched) {
            return fetched
        }
        if let fetching = fetches[upload] {
            return await fetching.value
        }
        let fetching = Task { await fetch(upload) }
        fetches[upload] = fetching
        let file = await fetching.value
        fetches[upload] = nil
        return file
    }

    public func cancelUploads() async {
        await uploader.cancelAllUploads()
    }

    public func cancelAndDeleteAll() async throws {
        await uploader.cancelAllUploads()
        for folder in [folders.originals, folders.uploads, folders.fetched, folders.drafts]
        where Self.exists(folder) {
            try FileManager.default.removeItem(at: folder)
        }
    }

    let folders: Folders
    private let uploader: any MealPhotoUploader
    private let downscale: @Sendable (Data) throws -> Data
    private let client: NuToriAPIClient
    private let errorReporting: any ErrorReportingSession
    private var fetches: [MealPhotoUpload: Task<URL?, Never>] = [:]
    private var discardedMealIds: Set<UUID> = []

    private enum UploadOutcome {
        case delivered
        case abandoned
        case retryLater

        init(_ result: MealPhotoUploadResult) {
            switch result {
            case .responded(let statusCode) where (200..<300).contains(statusCode):
                self = .delivered
            case .responded(400), .responded(413), .responded(415):
                self = .abandoned
            case .responded, .failed:
                self = .retryLater
            }
        }
    }

    private func reportFailure(of result: MealPhotoUploadResult) async {
        switch result {
        case .responded(let statusCode) where (200..<300).contains(statusCode):
            return
        case .responded(401), .responded(AppBuildVerdict.unsupportedStatusCode), .responded(429):
            return
        case .responded:
            await errorReporting.report(.photoUpload, cause: nil)
        case .failed(let error):
            await errorReporting.report(error, as: .photoUpload)
        }
    }

    static func exists(_ file: URL) -> Bool {
        FileManager.default.fileExists(atPath: file.path(percentEncoded: false))
    }

    private func startUpload(_ upload: MealPhotoUpload) async {
        let request = await client.mealPhotoUploadRequest(photoId: upload.photoId)
        await uploader.startUpload(upload, file: uploadFile(of: upload), request: request)
    }

    private func fetch(_ upload: MealPhotoUpload) async -> URL? {
        guard case .photo(let photo)? = try? await client.fetchMealPhoto(id: upload.photoId),
            !discardedMealIds.contains(upload.mealId)
        else {
            return nil
        }
        let file = fetchedFile(of: upload)
        do {
            try write(photo, to: file)
        } catch {
            return nil
        }
        return file
    }

    private static func filesByPhotoId(in folder: URL) -> [UUID: URL] {
        Dictionary(
            contents(of: folder).flatMap(contents).compactMap { file in
                UUID(uuidString: file.deletingPathExtension().lastPathComponent).map { ($0, file) }
            }, uniquingKeysWith: { first, _ in first })
    }

    private static func contents(of folder: URL) -> [URL] {
        (try? FileManager.default.contentsOfDirectory(
            at: folder, includingPropertiesForKeys: nil)) ?? []
    }

    private func pendingUploads() -> [MealPhotoUpload] {
        Self.contents(of: folders.uploads).flatMap { mealFolder -> [MealPhotoUpload] in
            guard let mealId = UUID(uuidString: mealFolder.lastPathComponent) else { return [] }
            return Self.contents(of: mealFolder).compactMap { file in
                UUID(uuidString: file.deletingPathExtension().lastPathComponent).map {
                    MealPhotoUpload(mealId: mealId, photoId: $0)
                }
            }
        }
    }

    func write(_ data: Data, to file: URL) throws {
        try FileManager.default.createDirectory(
            at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
        try data.write(to: file, options: .atomic)
    }

    private func removeFolders(ofMeal mealId: UUID) {
        for folder in [folders.originals, folders.uploads, folders.fetched] {
            try? FileManager.default.removeItem(at: folder.appending(path: mealId.uuidString))
        }
    }

    private func originalFile(of upload: MealPhotoUpload) -> URL {
        folders.originals.appending(
            path: "\(upload.mealId.uuidString)/\(upload.photoId.uuidString)")
    }

    private func uploadFile(of upload: MealPhotoUpload) -> URL {
        folders.uploads.appending(
            path: "\(upload.mealId.uuidString)/\(upload.photoId.uuidString).jpg")
    }

    private func fetchedFile(of upload: MealPhotoUpload) -> URL {
        folders.fetched.appending(
            path: "\(upload.mealId.uuidString)/\(upload.photoId.uuidString).jpg")
    }
}
