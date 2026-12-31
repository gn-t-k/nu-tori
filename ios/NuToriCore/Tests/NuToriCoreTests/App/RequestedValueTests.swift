import NuToriCore
import Testing

@MainActor
@Suite("続けて切り替えられる値", .timeLimit(.minutes(1)))
struct RequestedValueTests {
    let requested = RequestedValue<Bool>()
    let sending = HeldSending()

    @Test("送り終える前に切り替えても、すぐに最後の値を見せること")
    func showsLatestWhileSending() async {
        requested.request(true, send: sending.send)
        await sending.reaches(1)

        requested.request(false, send: sending.send)

        #expect(requested.latest == false)
        sending.finishAll()
    }

    @Test("送っているあいだに何度も切り替えたら、送り終えてから最後の値だけを送ること")
    func sendsLatestOnly() async {
        requested.request(true, send: sending.send)
        await sending.reaches(1)
        for value in [false, true, false] {
            requested.request(value, send: sending.send)
        }

        sending.finishAll()
        await finishes()

        #expect(sending.values == [true, false])
    }

    @Test("最後の値は、その値と一緒に渡した送り方で送ること")
    func sendsLatestWithItsOwnSend() async {
        let later = HeldSending()
        later.finishAll()
        requested.request(true, send: sending.send)
        await sending.reaches(1)
        requested.request(false, send: later.send)

        sending.finishAll()
        await finishes()

        #expect(sending.values == [true])
        #expect(later.values == [false])
    }

    @Test("送り終えたあとに切り替えた値も送ること")
    func sendsAgain() async {
        sending.finishAll()
        for value in [true, false] {
            requested.request(value, send: sending.send)
            await finishes()
        }

        #expect(sending.values == [true, false])
    }

    private func finishes() async {
        while requested.latest != nil {
            await Task.yield()
        }
    }

    @MainActor
    final class HeldSending {
        private(set) var values: [Bool] = []
        private var isHeld = true

        func send(_ value: Bool) async {
            values.append(value)
            while isHeld {
                await Task.yield()
            }
        }

        func finishAll() {
            isHeld = false
        }

        func reaches(_ count: Int) async {
            while values.count < count {
                await Task.yield()
            }
        }
    }
}
