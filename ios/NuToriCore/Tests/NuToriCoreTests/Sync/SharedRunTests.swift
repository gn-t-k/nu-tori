import Testing

@testable import NuToriCore

@Suite("走っている1回か、走り終えてからの新しい1回に乗せる仕事")
struct SharedRunTests {
    @Suite("1回が走っている間に、走り終えてから走らせるよう頼んだとき")
    struct StartAfterCurrentWhileRunning {
        let run = SharedRun<Int>()
        let started = Tally()
        let release = Tally()

        func work() -> @Sendable () async throws -> Int {
            { [started, release] in
                started.add()
                let number = started.count
                await release.reaches(1)
                return number
            }
        }

        @Test("走り終えた1回に乗らず、新しい1回を走らせてその値を返すこと", .timeLimit(.minutes(1)))
        func runsAgainAfterCurrent() async throws {
            let first = Task { try await run.join(work()) }
            await started.reaches(1)
            let second = Task { try await run.startAfterCurrent(work()) }
            for _ in 0..<100 { await Task.yield() }
            release.add()

            #expect(try await first.value == 1)
            #expect(try await second.value == 2)
        }
    }
}
