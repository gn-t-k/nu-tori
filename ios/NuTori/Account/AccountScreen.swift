import Foundation
import NuToriCore
import SwiftUI
import UIKit

struct AccountScreen: View {
    let subscription: AccountSubscriptionRow?
    let deletionMessage: String
    let openPaywall: () -> Void
    let personalNotes: PersonalNoteList
    let remembering: RememberingSetting
    let missingMealQuestions: [MissingMealQuestion]
    let showsMealFeedback: Bool
    let remindsMeals: Bool
    let remindsWeight: Bool
    let sendsUsageData: Bool
    let cameraAccess: CameraAccess
    let notificationPermission: NotificationPermission?
    let appVersion: String
    let appBuild: Int
    let actions: AccountActions
    let onClose: () -> Void

    var body: some View {
        List {
            if let subscription {
                subscriptionSection(subscription)
            }
            Section {
                NavigationLink {
                    PersonalNotesScreen(
                        notes: personalNotes,
                        remembering: remembering,
                        missingMealQuestions: missingMealQuestions,
                        performEdit: actions.performPersonalNoteEdit)
                } label: {
                    LabeledContent(
                        PersonalNotesScreen.title, value: "\(personalNotes.items.count)件")
                }
                .accessibilityIdentifier("personal-notes-row")
            }
            Section {
                NavigationLink {
                    HealthAccessScreen()
                } label: {
                    Text("ヘルスケア")
                }
            }
            Section {
                Toggle("食事の通知", isOn: shownRemindsMeals)
                    .disabled(requestedRemindsMeals != nil)
            } footer: {
                Text("食事の記録がないときに、朝や、いつもの食事の時刻のあとに知らせます。")
            }
            Section {
                Toggle("体重の通知", isOn: shownRemindsWeight)
                    .disabled(requestedRemindsWeight != nil)
            } footer: {
                Text("体重の記録がない日に、いつも量る時刻のあとに知らせます。")
            }
            Section {
                LabeledContent("通知の許可", value: notificationPermission?.label ?? "")
                    .accessibilityIdentifier("notification-permission")
                Button {
                    openURL(Self.notificationSettingsURL)
                    Task { await actions.openedNotificationSettings() }
                } label: {
                    externalLinkLabel("iPhone の設定を開く")
                }
            }
            Section {
                LabeledContent("カメラ", value: cameraAccess.label)
                    .accessibilityIdentifier("camera-access")
                externalLink("iPhone の設定を開く", url: Self.appSettingsURL)
            }
            Section {
                Toggle("食後のフィードバック", isOn: shownShowsMealFeedback)
                    .disabled(requestedShowsMealFeedback != nil)
            } footer: {
                // swiftlint:disable:next ui_forbidden_words - 何が文を書くかを、オンとオフを決める所で示す（#1338 で開発者が決めた文）
                Text("食事を記録するたびに、AI がひとことを出します。オフでも、自分から聞けば答えます。")
            }
            Section {
                Toggle("利用状況を送る", isOn: shownSendsUsageData)
                    .disabled(requestedSendsUsageData != nil)
            } footer: {
                Text(
                    PublicPages.linkedText(
                        "開いた画面や操作の回数などを送ります。写真・文章・体重や食事の値は送りません。送った分は1年で消えます。[送るもの](\(PublicPages.usageData))"
                    ))
            }
            Section {
                externalLink("App Store で評価する", url: PublicPages.appStoreReview)
                externalLink("プライバシーポリシー", url: PublicPages.privacyPolicy)
                externalLink("問い合わせ", url: inquiryURL)
            }
            Section {
                Button("サインアウト") {
                    Task { await requestSignOut() }
                }
                .disabled(isDeleting || isSigningOut)
            } footer: {
                Text("同じ Apple ID でサインインすると、記録はそのまま戻ります。")
            }
            Section {
                Button(role: .destructive) {
                    Task { await requestDeletion() }
                } label: {
                    HStack {
                        Text("アカウントを削除")
                        if isDeleting {
                            Spacer()
                            ProgressView()
                        }
                    }
                }
                .disabled(isDeleting || isSigningOut)
            } header: {
                if let deletionFailure {
                    Text(deletionFailure.message)
                        .font(.footnote)
                        .foregroundStyle(Color(.label))
                        .textCase(nil)
                        .accessibilityIdentifier("account-deletion-failure")
                }
            } footer: {
                Text("エラーの報告と利用状況のデータは、最長 90 日で消えます。")
            }
            Section {
            } footer: {
                Text("\(appVersion) (\(appBuild))")
                    .frame(maxWidth: .infinity)
                    .accessibilityIdentifier("app-version")
            }
        }
        .navigationTitle("アカウント")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .confirmationAction) {
                Button("完了", action: onClose)
                    .disabled(isDeleting || isSigningOut)
            }
        }
        .interactiveDismissDisabled(isDeleting || isSigningOut)
        .sheet(
            item: $presentedDeletionGuide,
            onDismiss: {
                // シートを閉じ終えてから出さないと、確かめのダイアログが出ない
                if proceedsAfterDeletionGuide {
                    proceedsAfterDeletionGuide = false
                    confirmingDeletion = true
                }
            }
        ) { presented in
            AccountDeletionGuideSheet(
                guide: presented.guide,
                actions: AccountDeletionGuideSheet.Actions(
                    reread: actions.rereadAccountDeletionGuide,
                    openedManageSubscriptions: actions.openedManageSubscriptions,
                    proceedToDeletion: {
                        proceedsAfterDeletionGuide = true
                        presentedDeletionGuide = nil
                    },
                    cancel: { presentedDeletionGuide = nil }
                )
            )
        }
        .confirmationDialog(
            "サインアウトしますか？", isPresented: confirmingSignOut, titleVisibility: .visible
        ) {
            Button("サインアウト", role: .destructive) {
                Task { await signOutAfterConfirming() }
            }
            Button("キャンセル", role: .cancel) {}
        } message: {
            Text(
                "まだ送っていない記録があります。同じ Apple ID でサインインすると送ります。ほかの Apple ID でサインインすると、この iPhone から消えます。"
            )
        }
        .alert("アカウントを削除しますか？", isPresented: $confirmingDeletion) {
            Button("アカウントを削除", role: .destructive) {
                Task { await deleteAccount() }
            }
            Button("キャンセル", role: .cancel) {}
        } message: {
            Text(deletionMessage)
        }
        .task {
            accountId = await actions.signedInAccountId()
        }
    }

    init(
        subscription: AccountSubscriptionRow?,
        deletionMessage: String,
        openPaywall: @escaping () -> Void,
        personalNotes: PersonalNoteList,
        remembering: RememberingSetting,
        missingMealQuestions: [MissingMealQuestion],
        showsMealFeedback: Bool,
        remindsMeals: Bool,
        remindsWeight: Bool,
        sendsUsageData: Bool,
        cameraAccess: CameraAccess,
        notificationPermission: NotificationPermission?,
        deletion: Deletion,
        signOutStep: SignOutStep,
        appVersion: String,
        appBuild: Int,
        actions: AccountActions,
        onClose: @escaping () -> Void
    ) {
        self.subscription = subscription
        self.deletionMessage = deletionMessage
        self.openPaywall = openPaywall
        self.personalNotes = personalNotes
        self.remembering = remembering
        self.missingMealQuestions = missingMealQuestions
        self.showsMealFeedback = showsMealFeedback
        self.remindsMeals = remindsMeals
        self.remindsWeight = remindsWeight
        self.sendsUsageData = sendsUsageData
        self.cameraAccess = cameraAccess
        self.notificationPermission = notificationPermission
        self.appVersion = appVersion
        self.appBuild = appBuild
        self.actions = actions
        self.onClose = onClose
        _deletion = State(initialValue: deletion)
        _signOutStep = State(initialValue: signOutStep)
    }

    enum Deletion {
        case idle
        case deleting
        case failed(AccountDeletionFailure)
    }

    enum SignOutStep {
        case idle
        case checkingPendingWrites
        case confirming
        case signingOut
    }

    private struct PresentedDeletionGuide: Identifiable {
        let id = UUID()
        let guide: AccountDeletionGuide
    }

    @Environment(\.openURL) private var openURL
    @State private var requestedShowsMealFeedback: Bool?
    @State private var requestedRemindsMeals: Bool?
    @State private var requestedRemindsWeight: Bool?
    @State private var requestedSendsUsageData: Bool?
    @State private var accountId: String?
    @State private var deletion: Deletion
    @State private var confirmingDeletion = false
    @State private var signOutStep: SignOutStep
    @State private var presentedDeletionGuide: PresentedDeletionGuide?
    @State private var preparingDeletion = false
    @State private var proceedsAfterDeletionGuide = false

    private static let appSettingsURL = URL(string: UIApplication.openSettingsURLString)!
    private static let notificationSettingsURL = URL(
        string: UIApplication.openNotificationSettingsURLString)!

    private var isSigningOut: Bool {
        switch signOutStep {
        case .checkingPendingWrites, .signingOut: true
        case .idle, .confirming: false
        }
    }

    private var confirmingSignOut: Binding<Bool> {
        Binding(
            get: {
                switch signOutStep {
                case .confirming: true
                case .idle, .checkingPendingWrites, .signingOut: false
                }
            },
            set: { presented in
                // 外を押して閉じたとき。ボタンで閉じたときは、ボタンの操作より先に来ることがある
                guard !presented, case .confirming = signOutStep else { return }
                signOutStep = .idle
            }
        )
    }

    private var isDeleting: Bool {
        switch deletion {
        case .deleting: true
        case .idle, .failed: false
        }
    }

    private var deletionFailure: AccountDeletionFailure? {
        switch deletion {
        case .idle, .deleting: nil
        case .failed(let failure): failure
        }
    }

    private var shownShowsMealFeedback: Binding<Bool> {
        Binding(
            get: { requestedShowsMealFeedback ?? showsMealFeedback },
            set: { requested in
                requestedShowsMealFeedback = requested
                Task {
                    await actions.setShowsMealFeedback(requested)
                    requestedShowsMealFeedback = nil
                }
            }
        )
    }

    private var shownRemindsMeals: Binding<Bool> {
        Binding(
            get: { requestedRemindsMeals ?? remindsMeals },
            set: { requested in
                requestedRemindsMeals = requested
                Task {
                    await actions.setRemindsMeals(requested)
                    requestedRemindsMeals = nil
                }
            }
        )
    }

    private var shownRemindsWeight: Binding<Bool> {
        Binding(
            get: { requestedRemindsWeight ?? remindsWeight },
            set: { requested in
                requestedRemindsWeight = requested
                Task {
                    await actions.setRemindsWeight(requested)
                    requestedRemindsWeight = nil
                }
            }
        )
    }

    private var shownSendsUsageData: Binding<Bool> {
        Binding(
            get: { requestedSendsUsageData ?? sendsUsageData },
            set: { requested in
                requestedSendsUsageData = requested
                Task {
                    if requested {
                        await actions.turnOnUsageData()
                    } else {
                        await actions.turnOffUsageData()
                    }
                    requestedSendsUsageData = nil
                }
            }
        )
    }

    private var inquiryURL: URL {
        var components = URLComponents(
            string:
                "https://docs.google.com/forms/d/e/1FAIpQLSdK6EJ0RBZ_-eTgptzCicXlPRQZewtAJXcMKPgVFjnMucZjFQ/viewform"
        )!
        components.queryItems = [URLQueryItem(name: "usp", value: "pp_url")]
        if let accountId {
            components.queryItems?.append(URLQueryItem(name: "entry.206742813", value: accountId))
        }
        return components.url!
    }

    private func subscriptionSection(_ row: AccountSubscriptionRow) -> some View {
        Section {
            if row.opensPaywall {
                Button(action: openPaywall) {
                    HStack {
                        // ボタンに付けた .primary が値にも及ぶので、ほかの行の値と同じ secondary に戻す
                        LabeledContent("サブスクリプション") {
                            Text(row.value)
                                .foregroundStyle(.secondary)
                        }
                        Spacer(minLength: 0)
                        Image(systemName: "chevron.right")
                            .font(.footnote.weight(.semibold))
                            .foregroundStyle(.tertiary)
                    }
                }
                .foregroundStyle(.primary)
                .accessibilityIdentifier("subscription-row")
            } else {
                LabeledContent("サブスクリプション", value: row.value)
                    .accessibilityIdentifier("subscription-row")
            }
        }
    }

    private func externalLink(_ title: String, url: URL) -> some View {
        Button {
            openURL(url)
        } label: {
            externalLinkLabel(title)
        }
    }

    private func externalLinkLabel(_ title: String) -> some View {
        HStack {
            Text(title)
            Spacer()
            Image(systemName: "arrow.up.right")
                .font(.footnote)
                .foregroundStyle(.secondary)
        }
    }

    private func requestDeletion() async {
        guard !preparingDeletion else { return }
        preparingDeletion = true
        defer { preparingDeletion = false }
        guard let guide = await actions.accountDeletionGuide() else {
            confirmingDeletion = true
            return
        }
        presentedDeletionGuide = PresentedDeletionGuide(guide: guide)
        await actions.openedAccountDeletionGuide()
    }

    private func requestSignOut() async {
        guard case .idle = signOutStep else { return }
        signOutStep = .checkingPendingWrites
        if await actions.hasPendingWrites() {
            signOutStep = .confirming
        } else {
            await signOut()
        }
    }

    // ダイアログのボタンより先に、閉じた知らせで `.idle` に戻っていることがある
    private func signOutAfterConfirming() async {
        switch signOutStep {
        case .idle, .confirming: await signOut()
        case .checkingPendingWrites, .signingOut: return
        }
    }

    private func signOut() async {
        signOutStep = .signingOut
        await actions.signOut()
        signOutStep = .idle
    }

    private func deleteAccount() async {
        if isDeleting { return }
        deletion = .deleting
        if let failure = await actions.deleteAccount() {
            deletion = .failed(failure)
        } else {
            deletion = .idle
        }
    }
}

extension NotificationPermission {
    fileprivate var label: String {
        switch self {
        case .permitted: "許可している"
        case .notPermitted: "許可していない"
        case .notYetRequested: "まだ求めていない"
        }
    }
}
