import NuToriCore
import Synchronization
import Testing

@Suite("ページの保存と、読み書きの順番")
struct PageSaveGateTests {
    let gate = PageSaveGate()
    let log = Log()

    @Test("ページの保存のあいだに来た読み書きは、保存が全部終わってから動くこと")
    func accessWaitsForWholePage() async {
        await withTaskGroup { group in
            await gate.savingPage {
                note("1つ目の保存")
                group.addTask { await gate.accessing { note("読み書き") } }
                await Self.letOthersRun()
                note("2つ目の保存")
            }
        }

        #expect(log.entries.withLock { $0 } == ["1つ目の保存", "2つ目の保存", "読み書き"])
    }

    @Test("読み書きの途中では、ページの保存を始めないこと")
    func pageWaitsForRunningAccess() async {
        await withTaskGroup { group in
            await gate.accessing {
                group.addTask { await gate.savingPage { note("ページの保存") } }
                await Self.letOthersRun()
                note("読み書き")
            }
        }

        #expect(log.entries.withLock { $0 } == ["読み書き", "ページの保存"])
    }

    @Test("ページの保存が無いあいだ、読み書きは互いを待たないこと")
    func accessesRunTogether() async {
        await gate.accessing {
            await gate.accessing { note("重なった読み書き") }
        }

        #expect(log.entries.withLock { $0 } == ["重なった読み書き"])
    }

    @Test("ページの保存に失敗しても、待っていた読み書きと次の保存が動くこと")
    func failureReleasesWaiting() async {
        struct Failure: Error {}

        await withTaskGroup { group in
            _ = await #expect(throws: Failure.self) {
                try await gate.savingPage {
                    group.addTask { await gate.accessing { note("読み書き") } }
                    await Self.letOthersRun()
                    throw Failure()
                }
            }
        }
        await gate.savingPage { note("次の保存") }

        #expect(log.entries.withLock { $0 } == ["読み書き", "次の保存"])
    }

    @Test("たくさんの保存と読み書きが重なっても、保存の途中を読まず、全部が終わること")
    func neverReadsHalfPage() async {
        let halves = Mutex((first: 0, second: 0))
        let mixed = Mutex(0)

        await withTaskGroup { group in
            for turn in 1...200 {
                group.addTask {
                    await gate.savingPage {
                        halves.withLock { $0.first = turn }
                        await Task.yield()
                        halves.withLock { $0.second = turn }
                    }
                }
                for _ in 0..<5 {
                    group.addTask {
                        await gate.accessing {
                            let isMixed = halves.withLock { $0.first != $0.second }
                            if isMixed { mixed.withLock { $0 += 1 } }
                        }
                    }
                }
            }
        }

        #expect(mixed.withLock { $0 } == 0)
    }

    private func note(_ entry: String) {
        log.entries.withLock { $0.append(entry) }
    }

    private static func letOthersRun() async {
        for _ in 0..<100 { await Task.yield() }
    }

    final class Log: Sendable {
        let entries = Mutex<[String]>([])
    }
}
