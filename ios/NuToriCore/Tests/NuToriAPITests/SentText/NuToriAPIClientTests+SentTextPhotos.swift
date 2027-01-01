import Foundation
import NuToriTestSupport
import Testing

@testable import NuToriAPI

extension NuToriAPIClientTests {
    @Suite("送った文章の写真を読むとき")
    struct SentTextPhotos {
        static let id = "00000000-0000-4000-8000-0000000000d1"

        static func client(photos: String) -> NuToriAPIClient {
            NuToriAPIClient(
                serverURL: URL(string: "https://api.example")!,
                transport: ClientTransportMock.ok(
                    json: """
                        {"changes":[
                          {"sequence":1,"kind":"sent_text","recordId":"\(id)",
                           "record":{"id":"\(id)","body":"どれがいい？","sentAt":1767225660000,
                             "timeZone":"Asia/Tokyo"\(photos)}}
                        ],"hasMore":false,"nextAfterSequence":1,"startedOn":"2026-09-29"}
                        """
                ),
                appBuildGate: .sample,
                sessionToken: { "session-1" }
            )
        }

        static func pulledPhotoIds(photos: String) async throws -> [[UUID]] {
            let result = try await client(photos: photos).pullSyncChanges(
                afterSequence: 0, clientState: .fixture())
            guard case .pulled(let page) = result else { return [] }
            return page.changes.compactMap {
                if case .sentText(let sentText) = $0 { sentText.photoIds } else { nil }
            }
        }

        @Test("会話の写真の ID を、届いた順に持つこと")
        func keepsPhotoIds() async throws {
            let first = try #require(UUID(uuidString: "00000000-0000-4000-8000-0000000000c1"))
            let second = try #require(UUID(uuidString: "00000000-0000-4000-8000-0000000000c2"))

            let photoIds = try await Self.pulledPhotoIds(
                photos:
                    #","photos":[{"id":"\#(first.canonicalString)"},{"id":"\#(second.canonicalString)"}]"#
            )

            #expect(photoIds == [[first, second]])
        }

        @Test("写真の欄が無い応答も、写真の無い文章として読むこと")
        func readsWithoutPhotos() async throws {
            #expect(try await Self.pulledPhotoIds(photos: "") == [[]])
        }
    }
}
