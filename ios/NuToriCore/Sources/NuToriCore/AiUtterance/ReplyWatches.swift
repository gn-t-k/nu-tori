public import Foundation
public import NuToriAPI

public actor ReplyWatches {
    public init(
        watch: @escaping @Sendable (UUID) async throws -> NuToriAPIClient.WatchReplyResult,
        onStreams: @escaping @Sendable ([UUID: ReplyStream]) async -> Void,
        onClosed: @escaping @Sendable () async -> Void
    ) {
        self.watch = watch
        self.onStreams = onStreams
        self.onClosed = onClosed
    }

    public var connectedSentTextIds: Set<UUID> {
        Set(tasks.keys)
    }

    public func follow(awaiting sentTextIds: Set<UUID>) async {
        givenUp.formIntersection(sentTextIds)
        let settledStreams = streams.keys.filter {
            !sentTextIds.contains($0) && tasks[$0] == nil
        }
        if !settledStreams.isEmpty {
            for sentTextId in settledStreams {
                streams[sentTextId] = nil
            }
            await onStreams(streams)
        }
        for sentTextId in sentTextIds
        where tasks[sentTextId] == nil && !givenUp.contains(sentTextId) {
            tasks[sentTextId] = Task { await self.run(sentTextId) }
        }
    }

    public func stopAll() async {
        for task in tasks.values {
            task.cancel()
        }
        tasks = [:]
        givenUp = []
        if !streams.isEmpty {
            streams = [:]
            await onStreams(streams)
        }
    }

    private let watch: @Sendable (UUID) async throws -> NuToriAPIClient.WatchReplyResult
    private let onStreams: @Sendable ([UUID: ReplyStream]) async -> Void
    private let onClosed: @Sendable () async -> Void
    private var tasks: [UUID: Task<Void, Never>] = [:]
    private var streams: [UUID: ReplyStream] = [:]
    private var givenUp: Set<UUID> = []

    private func run(_ sentTextId: UUID) async {
        let ending = await receive(sentTextId)
        guard !Task.isCancelled else { return }
        tasks[sentTextId] = nil
        switch ending {
        case .outcome, .failed:
            givenUp.insert(sentTextId)
        case .closedEarly:
            break
        }
        await onClosed()
    }

    private enum Ending {
        case outcome
        case closedEarly
        case failed
    }

    private func receive(_ sentTextId: UUID) async -> Ending {
        guard case .watching(let events) = try? await watch(sentTextId) else { return .failed }
        do {
            for try await event in events {
                guard !Task.isCancelled else { return .closedEarly }
                var stream = streams[sentTextId] ?? ReplyStream()
                stream.receive(event)
                if streams[sentTextId] != stream {
                    streams[sentTextId] = stream
                    await onStreams(streams)
                }
                if event.isOutcome { return .outcome }
            }
            return .closedEarly
        } catch {
            return .failed
        }
    }
}
