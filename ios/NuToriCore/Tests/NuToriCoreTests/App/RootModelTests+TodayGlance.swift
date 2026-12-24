import NuToriCore
import Testing

extension RootModelTests {
    @MainActor
    @Suite("ウィジェットに今日の様子を渡したあと")
    struct TodayGlancePublished {
        let device: RootModelDevice

        init() async throws {
            device = try RootModelDevice()
            await device.model.open()
            try #require(device.todayGlances.latest != nil)
        }

        @Test("サインアウトしたら、今日の様子を取り下げること")
        func withdrawsOnSignOut() async {
            await device.model.signOut()
            await device.todayGlances.withdrawals.reaches(1)

            #expect(device.todayGlances.latest == nil)
        }

        @Test("アカウントを消したら、今日の様子を取り下げること")
        func withdrawsOnAccountDeletion() async {
            _ = await device.model.deleteAccount()
            await device.todayGlances.withdrawals.reaches(1)

            #expect(device.todayGlances.latest == nil)
        }

        @Test("ウィジェットから始めかけた記録を片づけること")
        func clearsQuickStartOnSignOut() async {
            device.model.open(.camera)
            await device.model.signOut()

            #expect(device.model.quickStart == nil)
        }
    }
}
