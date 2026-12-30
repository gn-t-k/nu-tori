public import Foundation
import OpenAPIRuntime

extension NuToriAPIClient {
    public func pushSyncWrites(
        _ writes: [SyncWrite],
        isFinalBatch: Bool,
        clientState: SyncClientState
    ) async throws -> PushSyncWritesResult {
        let output = try await client.pushSyncWrites(
            body: .json(
                .init(
                    clientState: .init(clientState),
                    writes: try writes.map { try $0.wire().body },
                    isFinalBatch: isFinalBatch
                )
            )
        )
        switch output {
        case .ok(let ok):
            return .pushed(try ok.body.json.results.map(SyncWriteResult.init))
        case .badRequest:
            return .badRequest
        case .unauthorized:
            return .sessionExpired
        case .tooManyRequests:
            return .rateLimited
        case .undocumented(let statusCode, _):
            throw UndocumentedStatusError(statusCode: statusCode)
        }
    }

    public func pullSyncChanges(
        afterSequence: Int,
        clientState: SyncClientState
    ) async throws -> PullSyncChangesResult {
        let output = try await client.pullSyncChanges(
            query: .init(clientState, afterSequence: afterSequence)
        )
        switch output {
        case .ok(let ok):
            return .pulled(SyncChangesPage(try ok.body.json))
        case .badRequest:
            return .badRequest
        case .unauthorized:
            return .sessionExpired
        case .tooManyRequests:
            return .rateLimited
        case .undocumented(let statusCode, _):
            throw UndocumentedStatusError(statusCode: statusCode)
        }
    }

    public func pullSyncHistory(
        kinds: [String],
        beforeSequence: Int?,
        timeZone: TimeZone
    ) async throws -> PullSyncHistoryResult {
        let output = try await client.pullSyncHistory(
            query: .init(
                kinds: kinds, beforeSequence: beforeSequence, timeZone: timeZone.identifier))
        switch output {
        case .ok(let ok):
            let body = try ok.body.json
            return .pulled(
                SyncHistoryPage(
                    changes: body.changes.map(SyncChange.init),
                    nextBeforeSequence: body.nextBeforeSequence,
                    newestSequence: body.newestSequence, completeFrom: body.completeFrom,
                    startedOn: body.startedOn))
        case .badRequest:
            return .badRequest
        case .unauthorized:
            return .sessionExpired
        case .tooManyRequests:
            return .rateLimited
        case .undocumented(let statusCode, _):
            throw UndocumentedStatusError(statusCode: statusCode)
        }
    }

    public enum PushSyncWritesResult: Sendable, Equatable {
        case pushed([SyncWriteResult])
        case badRequest
        case sessionExpired
        case rateLimited
    }

    public enum PullSyncChangesResult: Sendable, Equatable {
        case pulled(SyncChangesPage)
        case badRequest
        case sessionExpired
        case rateLimited
    }

    public enum PullSyncHistoryResult: Sendable, Equatable {
        case pulled(SyncHistoryPage)
        case badRequest
        case sessionExpired
        case rateLimited
    }

    public struct MalformedResponseError: Error, Equatable {
        public let reason: String
    }
}

extension Operations.PushSyncWrites.Input.Body.JsonPayload.ClientStatePayload {
    fileprivate init(_ clientState: SyncClientState) {
        self.init(
            deviceId: clientState.deviceId.canonicalString,
            timeZone: clientState.timeZone.identifier,
            appVersion: clientState.appVersion,
            osVersion: clientState.osVersion,
            pendingWriteCount: clientState.pendingWriteCount,
            oldestPendingWriteAgeSeconds: clientState.oldestPendingWriteAge.map {
                Int($0.components.seconds)
            },
            pendingPhotoCount: clientState.pendingPhotoCount
        )
    }
}

extension Operations.PullSyncChanges.Input.Query {
    fileprivate init(_ clientState: SyncClientState, afterSequence: Int) {
        self.init(
            deviceId: clientState.deviceId.canonicalString,
            timeZone: clientState.timeZone.identifier,
            appVersion: clientState.appVersion,
            osVersion: clientState.osVersion,
            pendingWriteCount: clientState.pendingWriteCount,
            oldestPendingWriteAgeSeconds: clientState.oldestPendingWriteAge.map {
                Int($0.components.seconds)
            },
            pendingPhotoCount: clientState.pendingPhotoCount,
            afterSequence: afterSequence
        )
    }
}

extension SyncWriteResult {
    fileprivate init(_ result: Components.Schemas.SyncWriteResult) throws {
        guard let writeId = UUID(uuidString: result.writeId) else {
            throw NuToriAPIClient.MalformedResponseError(reason: "書き込みの ID が UUID でない")
        }
        switch result.result {
        case "applied":
            self.init(writeId: writeId, outcome: .applied, current: nil)
        case "ignored_duplicate":
            self.init(writeId: writeId, outcome: .ignoredDuplicate, current: nil)
        case "ignored_tombstone":
            self.init(writeId: writeId, outcome: .ignoredTombstone, current: nil)
        case "kept_corrected":
            self.init(writeId: writeId, outcome: .keptCorrected, current: nil)
        case "rejected":
            guard let reason = result.rejectionReason else {
                throw NuToriAPIClient.MalformedResponseError(reason: "受け付けなかった理由が無い")
            }
            self.init(
                writeId: writeId,
                outcome: .rejected(RejectionReason(reason)),
                current: result.current.flatMap(Current.init)
            )
        // swiftlint:disable:next no_default_in_switch - サーバーの名前は文字列で、知らない値が来る
        default:
            self.init(writeId: writeId, outcome: .unknown(result: result.result), current: nil)
        }
    }
}

extension SyncWriteResult.Current {
    fileprivate init?(_ current: Components.Schemas.SyncWriteCurrent) {
        switch current.status {
        case "value":
            guard let change = current.change.map(SyncChange.init) else { return nil }
            self = .value(change)
        case "deleted":
            guard let change = current.change.map(SyncChange.init) else { return nil }
            self = .deleted(change)
        case "absent":
            self = .absent
        // swiftlint:disable:next no_default_in_switch - サーバーの名前は文字列で、知らない値が来る
        default:
            return nil
        }
    }
}

extension SyncWriteResult.RejectionReason {
    // サーバーの名前との対応は serverName の1か所に置き、文字列から読むときもそれを引く
    fileprivate init(_ reason: String) {
        self = Self.known.first { $0.serverName == reason } ?? .unknown(reason: reason)
    }

    private static let known: [Self] = [
        .outOfRange, .invalidTimeZone, .versionTooLow, .recordNotFound, .recordBeforeStartedOn,
        .invalidEntryMethod, .duplicatePhotoIds, .photoAlreadyUsed, .sentTextAlreadyUsed,
        .invalidNoticeType, .invalidTargetOn, .ingredientsReplaced, .lastIngredient,
        .awaitingEstimation, .notClassifiedAsMeal, .replyNotFailed, .sourceChanged,
        .retriedTooOften,
    ]

    var serverName: String {
        switch self {
        case .outOfRange: "out_of_range"
        case .invalidTimeZone: "invalid_time_zone"
        case .versionTooLow: "version_too_low"
        case .recordNotFound: "record_not_found"
        case .recordBeforeStartedOn: "record_before_started_on"
        case .invalidEntryMethod: "invalid_entry_method"
        case .duplicatePhotoIds: "duplicate_photo_ids"
        case .photoAlreadyUsed: "photo_already_used"
        case .sentTextAlreadyUsed: "sent_text_already_used"
        case .invalidNoticeType: "invalid_notice_type"
        case .invalidTargetOn: "invalid_target_on"
        case .ingredientsReplaced: "ingredients_replaced"
        case .lastIngredient: "last_ingredient"
        case .awaitingEstimation: "awaiting_estimation"
        case .notClassifiedAsMeal: "not_classified_as_meal"
        case .replyNotFailed: "reply_not_failed"
        case .sourceChanged: "source_changed"
        case .retriedTooOften: "retried_too_often"
        case .unknown(let reason): reason
        }
    }
}

extension SyncChangesPage {
    fileprivate init(_ body: Operations.PullSyncChanges.Output.Ok.Body.JsonPayload) {
        self.init(
            changes: body.changes.map(SyncChange.init),
            hasMore: body.hasMore,
            nextAfterSequence: body.nextAfterSequence,
            startedOn: body.startedOn
        )
    }
}

extension SyncChange {
    fileprivate init(_ change: Components.Schemas.SyncChange) {
        self = RecordKindWireCodings.change(
            wireKind: change.kind, recordId: change.recordId, record: change.record)
    }

    fileprivate init(_ change: Components.Schemas.SyncWriteCurrent.ChangePayload) {
        self = RecordKindWireCodings.change(
            wireKind: change.kind, recordId: change.recordId, record: change.record)
    }
}
