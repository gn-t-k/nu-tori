import Foundation
import NuToriAPI
import NuToriCore
import NuToriTestSupport
import Testing

extension RecordSyncTests {
    @Suite("サーバーが、返事をした次の取得で覚えたことを返すとき")
    struct PersonalNoteAfterReply {
        private func deviceAfterReply(finding: FakeSyncServer.PersonalNoteFinding) async throws
            -> RecordSyncDevice
        {
            let clock = SteppingClock()
            let device = try RecordSyncDevice(
                clock: clock,
                server: .passing(
                    .init(
                        records: [], startedOn: RecordSyncDevice.startedOn,
                        answerSentText: { _ in .reply("わかりました。") }, sentTextAnswerPulls: 1,
                        readPersonalNote: { _ in finding }),
                    clock: clock), goals: [try .maintaining()])
            _ = try await device.recordSync.perform(.sendText(TextDraft(text: "事情")), in: .gmt)
            var syncs = 1
            await device.reflection.finishedSyncs.reaches(syncs)
            while device.store.cache.personalNoteReadingCache.all().isEmpty {
                syncs = device.reflection.finishedSyncs.count + 1
                await device.advance(by: .seconds(3), untilFinishedSyncs: syncs)
            }
            return device
        }

        @Test("返事のあとも取りに行き、覚えたことを受け取ること")
        func followsReading() async throws {
            let device = try await deviceAfterReply(finding: .adds("えびは食べられない"))

            #expect(device.store.cache.personalNoteCache.all().map(\.body) == ["えびは食べられない"])
        }

        @Test("聞かれたことに「覚える」と答えて同期しても、足した1つのままなこと")
        func remembersOnce() async throws {
            let device = try await deviceAfterReply(finding: .asks("痛風がある"))
            let changeId = try #require(
                device.store.cache.personalNoteReadingCache.all().first?.changes.first?.id)

            _ = try await device.recordSync.perform(
                .answerPersonalNoteQuestion(changeId: changeId, remembers: true), in: .gmt)
            _ = try await device.recordSync.sync()

            #expect(device.store.cache.personalNoteCache.all().map(\.body) == ["痛風がある"])
        }
    }
}
