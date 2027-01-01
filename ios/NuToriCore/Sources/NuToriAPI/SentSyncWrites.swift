#if DEBUG
    public import Foundation

    public struct SentSyncWrites: Sendable, Equatable {
        public let clientState: SyncClientState
        public let isFinalBatch: Bool
        public let writes: [SyncWrite]

        public init(json: Data) throws {
            let payload = try JSONDecoder().decode(
                Operations.PushSyncWrites.Input.Body.JsonPayload.self, from: json)
            clientState = try SyncClientState(payload.clientState)
            isFinalBatch = payload.isFinalBatch
            writes = try payload.writes.map(SyncWrite.init)
        }

        public struct NonCanonicalIdError: Error {
            public let value: String
        }

        public struct MalformedBodyError: Error {
            public let reason: String
        }
    }

    extension SyncClientState {
        fileprivate init(
            _ state: Operations.PushSyncWrites.Input.Body.JsonPayload.ClientStatePayload
        ) throws {
            self.init(
                deviceId: try SentSyncWrites.uuid(state.deviceId),
                timeZone: try SentSyncWrites.knownTimeZone(state.timeZone),
                appVersion: state.appVersion,
                osVersion: state.osVersion,
                pendingWriteCount: state.pendingWriteCount,
                oldestPendingWriteAge: state.oldestPendingWriteAgeSeconds.map { .seconds($0) },
                pendingPhotoCount: state.pendingPhotoCount
            )
        }
    }

    extension SyncWrite {
        public var writeId: UUID {
            switch self {
            case .createWeightRecord(let writeId, _), .updateWeightRecord(let writeId, _),
                .sourceDeletedWeightRecord(let writeId, _),
                .updateAccountSettings(let writeId, _, _),
                .updateMealFeedbackSetting(let writeId, _, _),
                .updatePersonalNoteReadingSetting(let writeId, _, _),
                .updateHealthConditionNoteSetting(let writeId, _, _),
                .updateMealReminderSetting(let writeId, _, _),
                .updateWeightReminderSetting(let writeId, _, _),
                .createMeal(let writeId, _, _), .createUsualDishMeal(let writeId, _),
                .updateMeal(let writeId, _, _),
                .deleteMeal(let writeId, _), .retryMealEstimation(let writeId, _),
                .createDish(let writeId, _), .deleteDish(let writeId, _),
                .updateDish(let writeId, _),
                .updateIngredient(let writeId, _, _),
                .enterIngredient(let writeId, _), .deleteIngredient(let writeId, _),
                .estimateDishIngredient(let writeId, _, _, _),
                .createNotice(let writeId, _), .respondNotice(let writeId, _, _),
                .createSentText(let writeId, _), .resendSentTextAsConversation(let writeId, _),
                .resendSentText(let writeId, _),
                .recordPhotoConversationAsMeal(let writeId, _),
                .createPersonalNote(let writeId, _, _), .updatePersonalNote(let writeId, _, _),
                .deletePersonalNote(let writeId, _),
                .answerPersonalNoteQuestion(let writeId, _, _, _),
                .undoPersonalNoteChange(let writeId, _, _),
                .undoMealCorrections(let writeId, _),
                .answerAmountQuestion(let writeId, _, _),
                .answerMissingMealQuestion(let writeId, _, _):
                writeId
            }
        }

        fileprivate init(_ write: Components.Schemas.SyncWrite) throws {
            for coding in RecordKindWireCodings.all {
                if let sent = try coding.writes?.sentWrite(write) {
                    self = sent
                    return
                }
            }
            throw SentSyncWrites.MalformedBodyError(reason: "どの種類の適合も読まない書き込み")
        }
    }

    extension SentSyncWrites {
        static func uuid(_ value: String) throws -> UUID {
            if let uuid = UUID(canonicalString: value) {
                return uuid
            }
            guard UUID(uuidString: value) != nil else {
                throw MalformedBodyError(reason: "UUID でない \(value)")
            }
            throw NonCanonicalIdError(value: value)
        }

        static func knownTimeZone(_ identifier: String) throws -> TimeZone {
            guard let timeZone = TimeZone(identifier: identifier) else {
                throw MalformedBodyError(reason: "知らないタイムゾーン \(identifier)")
            }
            return timeZone
        }
    }
#endif
