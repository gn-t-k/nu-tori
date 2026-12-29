import Foundation
import NuToriCore
import SwiftData
import SwiftUI

struct AccountScreenContainer: View {
    let now: () -> Date
    let timeZone: () -> TimeZone
    let undelivered: UndeliveredRecords
    let actions: AccountActions
    let paywallActions: PaywallActions
    let onClose: () -> Void

    var body: some View {
        let standing = cachedSubscriptionStatuses.first?.subscriptionStatus().map {
            SubscriptionStanding(
                status: $0, now: now(), timeZone: timeZone())
        }
        AccountScreen(
            subscription: standing.map {
                AccountSubscriptionRow(
                    standing: $0, autoRenewal: autoRenewal,
                    timeZone: timeZone())
            },
            deletionMessage: AccountDeletionConfirmation.message(standing: standing),
            openPaywall: {
                guard let standing else { return }
                paywallRequest = PaywallRequest(
                    entry: .accountRow, standing: standing,
                    today: CalendarDay(containing: now(), in: timeZone()))
            },
            personalNotes: PersonalNoteList(
                notes: cachedPersonalNotes.map { $0.personalNote() }, undelivered: undelivered),
            remembering: RememberingSetting(cachedSettings.first?.accountSettings()),
            missingMealQuestions: cachedMissingMealQuestions.compactMap { $0.record() },
            showsMealFeedback: AccountSettings.showsMealFeedback(
                cachedSettings.first?.accountSettings()),
            remindsMeals: AccountSettings.remindsMeals(cachedSettings.first?.accountSettings()),
            remindsWeight: AccountSettings.remindsWeight(cachedSettings.first?.accountSettings()),
            sendsUsageData: UsageDataSetting.sendsUsageData(
                cachedSettings.first?.accountSettings()),
            cameraAccess: CameraAccess.current(),
            notificationPermission: notificationPermission,
            deletion: .idle,
            signOutStep: .idle,
            appVersion: Bundle.main.appVersion,
            appBuild: Bundle.main.appBuild,
            actions: actions,
            onClose: onClose
        )
        // 通知の許可を設定で変えても、カメラと違ってアプリは終わらないので、前面に戻ったときに読み直す
        .task(id: scenePhase) {
            guard scenePhase == .active else { return }
            notificationPermission = await actions.notificationPermission()
        }
        .task(id: [scenePhase == .active, paywallRequest == nil]) {
            guard scenePhase == .active, paywallRequest == nil else { return }
            autoRenewal = await actions.autoRenewal()
        }
        .paywallSheet($paywallRequest, actions: paywallActions)
    }

    @Query private var cachedSettings: [CachedAccountSettings]
    @Query private var cachedPersonalNotes: [CachedPersonalNote]
    @Query private var cachedMissingMealQuestions: [CachedMissingMealQuestion]
    @Query private var cachedSubscriptionStatuses: [CachedSubscriptionStatus]
    @Environment(\.scenePhase) private var scenePhase
    @State private var notificationPermission: NotificationPermission?
    @State private var autoRenewal = SubscriptionPurchases.AutoRenewal.unknown
    @State private var paywallRequest: PaywallRequest?
}
