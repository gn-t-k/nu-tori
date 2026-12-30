public import Foundation
public import HTTPTypes
public import NuToriAPI
public import NuToriCore
public import OpenAPIRuntime
import Synchronization

public final class ClientTransportMock: ClientTransport, @unchecked Sendable {
    public var requests: [(request: HTTPRequest, body: String?)] {
        recorded.withLock { $0 }
    }

    public var pushBodies: [SentSyncWrites] {
        get throws {
            try requests.filter { $0.request.path == "/v1/sync/writes" }.map {
                try Self.sentWrites($0.body)
            }
        }
    }

    public var pullQueries: [[String: String]] {
        get throws {
            try requests.filter { $0.request.path?.hasPrefix("/v1/sync/changes") == true }.map {
                guard
                    let components = URLComponents(
                        string: "https://api.example\($0.request.path ?? "")")
                else { throw URLError(.badURL) }
                return Dictionary(
                    uniqueKeysWithValues: (components.queryItems ?? []).map {
                        ($0.name, $0.value ?? "")
                    })
            }
        }
    }

    public struct HistoryQuery: Sendable, Equatable {
        public let kinds: [String]
        public let beforeSequence: String?

        public init(kinds: [String], beforeSequence: String?) {
            self.kinds = kinds
            self.beforeSequence = beforeSequence
        }
    }

    public var historyQueries: [HistoryQuery] {
        requests.filter { $0.request.path?.hasPrefix("/v1/sync/history") == true }.map {
            let items =
                URLComponents(string: "https://api.example\($0.request.path ?? "")")?.queryItems
                ?? []
            return HistoryQuery(
                kinds: items.filter { $0.name == "kinds" }.compactMap(\.value),
                beforeSequence: items.first { $0.name == "beforeSequence" }?.value)
        }
    }

    public static let emptyHistoryPage =
        #"{"changes":[],"nextBeforeSequence":null,"newestSequence":0,"completeFrom":null,"startedOn":null}"#

    public static let emptyPage =
        #"{"changes":[],"hasMore":false,"nextAfterSequence":0,"startedOn":null}"#

    public static func ok(status: HTTPResponse.Status = .ok, json: String? = nil)
        -> ClientTransportMock
    {
        ClientTransportMock { _, _ in
            guard let json else { return (HTTPResponse(status: status), nil) }
            return jsonResponse(status: status, json: json)
        }
    }

    public enum Current: Sendable {
        case absent
        case deleted(recordId: UUID)
        case weightRecord(WeightRecord)
        case deletedMeal(mealId: UUID)
        case unansweredNotice(Notice)
        case meal(SyncedMeal)
        case dish(SyncedDish)
        case ingredient(SyncedIngredient)
        case deletedDish(dishId: UUID)
        case deletedIngredient(ingredientId: UUID)

        var syncWriteCurrent: SyncWriteResult.Current {
            switch self {
            case .absent: .absent
            case .deleted(let recordId): .deleted(.weightRecordDeletion(recordId: recordId))
            case .deletedMeal(let mealId): .deleted(.mealDeletion(mealId: mealId))
            case .meal(let meal): .value(.meal(meal))
            case .dish(let dish): .value(.dish(dish))
            case .ingredient(let ingredient): .value(.ingredient(ingredient))
            case .deletedDish(let dishId): .deleted(.dishDeletion(dishId: dishId))
            case .deletedIngredient(let ingredientId):
                .deleted(.ingredientDeletion(ingredientId: ingredientId))
            case .unansweredNotice(let notice):
                .value(.notice(SyncedNotice(notice)))
            case .weightRecord(let record):
                .value(
                    .weightRecord(
                        SyncedWeightRecord(
                            id: record.id, weightKilograms: record.kilograms,
                            measuredAt: record.instant, timeZone: record.timeZone,
                            version: record.version, imported: nil)))
            }
        }
    }

    public static func sync(
        pushStatus: HTTPResponse.Status = .ok,
        rejectedWriteIndexes: Set<Int> = [],
        currents: [Int: Current] = [:],
        rejectionReasons: [Int: String] = [:],
        pullPages: [String] = [emptyPage],
        pullStatus: HTTPResponse.Status = .ok,
        historyPages: [String] = [emptyHistoryPage],
        historyStatuses: [HTTPResponse.Status] = [.ok],
        beforeAnswering: @escaping @Sendable (HTTPRequest) async throws -> Void = { _ in }
    ) -> ClientTransportMock {
        let pulls = Answers(pullPages)
        let histories = Answers(historyPages)
        let statuses = Answers(historyStatuses)
        return ClientTransportMock { request, body in
            try await beforeAnswering(request)
            if request.path == "/v1/sync/writes" {
                return try pushResponse(
                    status: pushStatus, body: body, rejectedWriteIndexes: rejectedWriteIndexes,
                    currents: currents, rejectionReasons: rejectionReasons)
            }
            if request.path?.hasPrefix("/v1/sync/history") == true {
                let status = statuses.next()
                guard status == .ok else { return (HTTPResponse(status: status), nil) }
                return jsonResponse(status: .ok, json: histories.next())
            }
            guard pullStatus == .ok else { return (HTTPResponse(status: pullStatus), nil) }
            return jsonResponse(status: .ok, json: pulls.next())
        }
    }

    public static func account(
        startStatus: HTTPResponse.Status = .created,
        accountId: String = "account-1",
        deleteStatus: HTTPResponse.Status = .noContent,
        onRequest: @escaping @Sendable (String) -> Void = { _ in }
    ) -> ClientTransportMock {
        ClientTransportMock { request, _ in
            let path = request.path ?? ""
            onRequest(path)
            switch path {
            case "/v1/sessions" where startStatus == .created:
                return jsonResponse(
                    status: .created,
                    json: #"{"sessionToken":"session-2","accountId":"\#(accountId)"}"#)
            case "/v1/sessions":
                return (HTTPResponse(status: startStatus), nil)
            case "/v1/account":
                return (HTTPResponse(status: deleteStatus), nil)
            // swiftlint:disable:next no_default_in_switch - パスは文字列で、差し替えが持たない経路が来る
            default:
                return (HTTPResponse(status: .notFound), nil)
            }
        }
    }

    public static func mealPhotos(_ photos: [UUID: Data]) -> ClientTransportMock {
        ClientTransportMock { request, _ in
            let path = request.path ?? ""
            let prefix = "/v1/meal-photos/"
            guard path.hasPrefix(prefix),
                let photoId = UUID(uuidString: String(path.dropFirst(prefix.count))),
                let photo = photos[photoId]
            else {
                return (HTTPResponse(status: .notFound), nil)
            }
            var response = HTTPResponse(status: .ok)
            response.headerFields[.contentType] = "image/jpeg"
            return (response, HTTPBody(photo))
        }
    }

    public static func replyStream(data: [String]) -> ClientTransportMock {
        ClientTransportMock { _, _ in
            var response = HTTPResponse(status: .ok)
            response.headerFields[.contentType] = "text/event-stream"
            return (response, HTTPBody(data.map { "data: \($0)\n\n" }.joined()))
        }
    }

    public static func replyStream(data: AsyncStream<String>) -> ClientTransportMock {
        ClientTransportMock { _, _ in
            var response = HTTPResponse(status: .ok)
            response.headerFields[.contentType] = "text/event-stream"
            return (
                response,
                HTTPBody(
                    data.map { "data: \($0)\n\n" }, length: .unknown, iterationBehavior: .single)
            )
        }
    }

    public static func goalSetup(
        respond:
            @escaping @Sendable (_ endpoint: String, _ body: String) async throws -> (
                status: HTTPResponse.Status, json: String?
            )
    ) -> ClientTransportMock {
        ClientTransportMock { request, body in
            let endpoint = String((request.path ?? "").split(separator: "/").last ?? "")
            let answer = try await respond(endpoint, body ?? "")
            guard let json = answer.json else { return (HTTPResponse(status: answer.status), nil) }
            return jsonResponse(status: answer.status, json: json)
        }
    }

    public static func termsAgreement(
        agreementRequired: Bool,
        termsVersion: String,
        agreeStatus: HTTPResponse.Status = .noContent,
        reachable: @escaping @Sendable () -> Bool = { true }
    ) -> ClientTransportMock {
        ClientTransportMock { request, _ in
            guard reachable() else { throw URLError(.notConnectedToInternet) }
            switch request.path ?? "" {
            case "/v1/terms-agreement":
                return jsonResponse(
                    status: .ok,
                    json:
                        #"{"agreementRequired":\#(agreementRequired),"termsVersion":"\#(termsVersion)"}"#
                )
            case "/v1/terms-agreements":
                return (HTTPResponse(status: agreeStatus), nil)
            // swiftlint:disable:next no_default_in_switch - パスは文字列で、差し替えが持たない経路が来る
            default:
                return (HTTPResponse(status: .notFound), nil)
            }
        }
    }

    public static func subscription(
        appAccountToken: String = "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b",
        report:
            @escaping @Sendable (_ body: String) async throws -> (
                status: HTTPResponse.Status, json: String?
            )
    ) -> ClientTransportMock {
        ClientTransportMock { request, body in
            switch request.path ?? "" {
            case "/v1/app-account-token":
                return jsonResponse(
                    status: .ok, json: #"{"appAccountToken":"\#(appAccountToken)"}"#)
            case "/v1/subscription-transactions":
                let answer = try await report(body ?? "")
                guard let json = answer.json else {
                    return (HTTPResponse(status: answer.status), nil)
                }
                return jsonResponse(status: answer.status, json: json)
            // swiftlint:disable:next no_default_in_switch - パスは文字列で、差し替えが持たない経路が来る
            default:
                return (HTTPResponse(status: .notFound), nil)
            }
        }
    }

    public static func error(_ error: any Error) -> ClientTransportMock {
        ClientTransportMock { _, _ in throw error }
    }

    @concurrent public func send(
        _ request: HTTPRequest,
        body: HTTPBody?,
        baseURL: URL,
        operationID: String
    ) async throws -> (HTTPResponse, HTTPBody?) {
        let bodyText: String? =
            if let body { try await String(collecting: body, upTo: .max) } else { nil }
        recorded.withLock { $0.append((request, bodyText)) }
        return try await respond(request, bodyText)
    }

    private final class Answers<Answer: Sendable>: @unchecked Sendable {
        private var answers: [Answer]

        init(_ answers: [Answer]) {
            self.answers = answers
        }

        func next() -> Answer {
            answers.count > 1 ? answers.removeFirst() : answers[0]
        }
    }

    private let respond: @Sendable (HTTPRequest, String?) async throws -> (HTTPResponse, HTTPBody?)
    private let recorded = Mutex<[(request: HTTPRequest, body: String?)]>([])

    private init(
        respond:
            @escaping @Sendable (HTTPRequest, String?) async throws -> (
                HTTPResponse, HTTPBody?
            )
    ) {
        self.respond = respond
    }

    private static func pushResponse(
        status: HTTPResponse.Status,
        body: String?,
        rejectedWriteIndexes: Set<Int>,
        currents: [Int: Current],
        rejectionReasons: [Int: String]
    ) throws -> (HTTPResponse, HTTPBody?) {
        guard status == .ok else {
            return (HTTPResponse(status: status), nil)
        }
        let writes = try sentWrites(body).writes
        let results = try writes.enumerated().map { index, write in
            let writeId = write.writeId.canonicalString
            guard rejectedWriteIndexes.contains(index) else {
                return #"{"writeId":"\#(writeId)","result":"applied"}"#
            }
            let current =
                try currents[index].map { #","current":\#(try $0.syncWriteCurrent.json())"# } ?? ""
            let reason = rejectionReasons[index] ?? "out_of_range"
            return
                #"{"writeId":"\#(writeId)","result":"rejected","rejectionReason":"\#(reason)"\#(current)}"#
        }
        return jsonResponse(status: .ok, json: #"{"results":[\#(results.joined(separator: ","))]}"#)
    }

    private static func sentWrites(_ body: String?) throws -> SentSyncWrites {
        guard let body else { throw MissingBodyError() }
        return try SentSyncWrites(json: Data(body.utf8))
    }

    private struct MissingBodyError: Error {}

    private static func jsonResponse(status: HTTPResponse.Status, json: String) -> (
        HTTPResponse, HTTPBody?
    ) {
        var response = HTTPResponse(status: status)
        response.headerFields[.contentType] = "application/json"
        return (response, HTTPBody(json))
    }
}
