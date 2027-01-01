import Foundation

struct SentTextWireCoding: RecordKindWriteWireCoding {
    let kind = Components.Schemas.RecordKindName.sentText

    var writes: (any RecordKindWriteWireCoding)? { self }

    func change(_ form: SyncChange.WireForm, recordId: String, record: some Encodable)
        -> SyncChange?
    {
        switch form {
        case .value:
            (try? record.decoded(as: SyncChange.SentTextPayload.self).syncedSentText)
                .map { .sentText($0) }
        case .deletion, .absence: nil
        }
    }

    func wire(of write: SyncWrite) -> SyncWrite.Wire? {
        if case .createSentText(let writeId, let sentText) = write {
            return .init(
                recordId: sentText.id,
                body: .createSentText(
                    .init(
                        id: writeId.canonicalString,
                        _type: .createSentText,
                        sentText: .init(
                            id: sentText.id.canonicalString,
                            body: sentText.body,
                            sentAt: sentText.sentAt.millisecondsSince1970,
                            timeZone: sentText.timeZone.identifier
                        ),
                        requestsPersonalNoteReading: true,
                        showsMealCorrections: true
                    )
                ))
        }
        if case .resendSentTextAsConversation(let writeId, let sentTextId) = write {
            return .init(
                recordId: sentTextId,
                body: .resendSentTextAsConversation(
                    .init(
                        id: writeId.canonicalString,
                        _type: .resendSentTextAsConversation,
                        sentTextId: sentTextId.canonicalString
                    )
                ))
        }
        if case .resendSentText(let writeId, let sentTextId) = write {
            return .init(
                recordId: sentTextId,
                body: .resendSentText(
                    .init(
                        id: writeId.canonicalString,
                        _type: .resendSentText,
                        sentTextId: sentTextId.canonicalString
                    )
                ))
        }
        if case .recordPhotoConversationAsMeal(let writeId, let sentTextId) = write {
            return .init(
                recordId: sentTextId,
                body: .recordPhotoConversationAsMeal(
                    .init(
                        id: writeId.canonicalString,
                        _type: .recordPhotoConversationAsMeal,
                        sentTextId: sentTextId.canonicalString
                    )
                ))
        }
        return nil
    }

    #if DEBUG
        func wire(of change: SyncChange) -> SyncChange.Wire? {
            if case .sentText(let sentText) = change {
                return .value(
                    id: sentText.id,
                    record: SyncChange.SentTextPayload(
                        id: sentText.id.canonicalString, body: sentText.body,
                        sentAt: sentText.sentAt.millisecondsSince1970,
                        timeZone: sentText.timeZone.identifier,
                        photos: sentText.photoIds.map { .init(id: $0.canonicalString) }))
            }
            if case .sentTextRemoval(let sentTextId) = change {
                return .deviceOnlyRemoval(id: sentTextId)
            }
            return nil
        }

        func sentWrite(_ wire: Components.Schemas.SyncWrite) throws -> SyncWrite? {
            if case .createSentText(let write) = wire {
                let sentText = write.sentText
                return .createSentText(
                    writeId: try uuid(write.id),
                    sentText: SyncedSentText(
                        id: try uuid(sentText.id),
                        body: sentText.body,
                        sentAt: Date(millisecondsSince1970: sentText.sentAt),
                        timeZone: try knownTimeZone(sentText.timeZone), photoIds: []))
            }
            if case .resendSentTextAsConversation(let write) = wire {
                return .resendSentTextAsConversation(
                    writeId: try uuid(write.id), sentTextId: try uuid(write.sentTextId))
            }
            if case .resendSentText(let write) = wire {
                return .resendSentText(
                    writeId: try uuid(write.id), sentTextId: try uuid(write.sentTextId))
            }
            if case .recordPhotoConversationAsMeal(let write) = wire {
                return .recordPhotoConversationAsMeal(
                    writeId: try uuid(write.id), sentTextId: try uuid(write.sentTextId))
            }
            return nil
        }
    #endif
}

extension SyncChange {
    struct SentTextPayload: Decodable {
        let id: String
        let body: String
        let sentAt: Int
        let timeZone: String
        // `photos` を返さない版のサーバーからも読む
        let photos: [Photo]?

        struct Photo: Decodable {
            let id: String
        }

        var syncedSentText: SyncedSentText? {
            guard let id = UUID(uuidString: id), let timeZone = TimeZone(identifier: timeZone)
            else {
                return nil
            }
            let photos = photos ?? []
            let photoIds = photos.compactMap { UUID(uuidString: $0.id) }
            guard photoIds.count == photos.count else { return nil }
            return SyncedSentText(
                id: id, body: body, sentAt: Date(millisecondsSince1970: sentAt),
                timeZone: timeZone, photoIds: photoIds)
        }
    }
}

#if DEBUG
    extension SyncChange.SentTextPayload: Encodable {}
    extension SyncChange.SentTextPayload.Photo: Encodable {}
#endif
