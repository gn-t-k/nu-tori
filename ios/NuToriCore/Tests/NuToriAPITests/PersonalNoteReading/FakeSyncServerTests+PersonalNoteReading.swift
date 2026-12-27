import Foundation
import NuToriTestSupport
import Testing

@testable import NuToriAPI

extension FakeSyncServerTests {
    @Suite("設定が一度も決まっていないときに問いを断り、設定からまた聞くように戻したとき")
    struct AsksAgainAfterDeclining {
        let client: NuToriAPIClient

        init() async throws {
            client = FakeSyncServerTests.client(
                .init(
                    records: [], startedOn: FakeSyncServerTests.startedOn,
                    answerSentText: { _ in .reply("わかりました。") },
                    readPersonalNote: { _ in .asks("痛風がある") }))
            let sentText = FakeSyncServerTests.sentText("痛風と言われた")
            let question = try #require(
                try await Self.changes(readFrom: sentText, by: client).first)
            _ = try await client.pushSyncWrites(
                [
                    .answerPersonalNoteQuestion(
                        writeId: UUID(), sentTextId: sentText.id, changeId: question.id,
                        remembers: false),
                    .updateHealthConditionNoteSetting(
                        writeId: UUID(), settingsId: UUID(), remembersHealthConditions: true),
                ], isFinalBatch: true, clientState: .fixture())
        }

        private static func changes(readFrom sentText: SyncedSentText, by client: NuToriAPIClient)
            async throws -> [SyncedPersonalNoteReading.Change]
        {
            _ = try await client.pushSyncWrites(
                [.createSentText(writeId: UUID(), sentText: sentText)], isFinalBatch: true,
                clientState: .fixture())
            _ = try await client.pullSyncChanges(afterSequence: 0, clientState: .fixture())
            let pulled = FakeSyncServerTests.changes(
                try await client.pullSyncChanges(afterSequence: 0, clientState: .fixture()))
            return pulled.flatMap { change -> [SyncedPersonalNoteReading.Change] in
                guard case .personalNoteReading(let reading) = change,
                    reading.sentTextId == sentText.id
                else { return [] }
                return reading.changes
            }
        }

        @Test("設定の記録を1つだけ持ち、戻した値にすること")
        func keepsOneSettings() async throws {
            let pulled = FakeSyncServerTests.changes(
                try await client.pullSyncChanges(afterSequence: 0, clientState: .fixture()))
            let settings = pulled.compactMap { change -> SyncedAccountSettings? in
                if case .accountSettings(let settings) = change { settings } else { nil }
            }

            #expect(settings.map(\.remembersHealthConditions) == [true])
        }

        @Test("次の文章のあとに、また聞くこと")
        func asksAgain() async throws {
            let changes = try await Self.changes(
                readFrom: FakeSyncServerTests.sentText("痛風と言われた"), by: client)

            #expect(changes.map(\.kind.isAsking) == [true])
        }
    }
}

extension SyncedPersonalNoteReading.Kind {
    fileprivate var isAsking: Bool {
        if case .asked = self { true } else { false }
    }
}
