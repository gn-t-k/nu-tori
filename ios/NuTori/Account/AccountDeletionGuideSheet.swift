import NuToriCore
import StoreKit
import SwiftUI

struct AccountDeletionGuideSheet: View {
    let actions: Actions

    var body: some View {
        NavigationStack {
            List {
                Section {
                    switch guide.renewal {
                    case .autoRenewing:
                        LabeledContent("サブスクリプション", value: guide.subscriptionText)
                        LabeledContent("次の請求", value: guide.nextBillingText)
                        LabeledContent("使える日", value: guide.usableIfCancelledText)
                    case .cancelled:
                        LabeledContent("サブスクリプション", value: "解約しました")
                        LabeledContent("使える日", value: guide.usableThroughText)
                    }
                } footer: {
                    switch guide.renewal {
                    case .autoRenewing:
                        Text("アカウントを削除しても、サブスクリプションは解約されず、Apple の請求は続きます。先にサブスクリプションを解約してください。")
                    case .cancelled: EmptyView()
                    }
                }
                Section {
                    switch guide.renewal {
                    case .autoRenewing:
                        step(systemImage: "1.circle") {
                            Button("サブスクリプションを解約") {
                                showsManageSubscriptions = true
                                Task { await actions.openedManageSubscriptions() }
                            }
                            .buttonStyle(.bordered)
                            .accessibilityIdentifier("manage-subscriptions")
                        }
                    case .cancelled:
                        step(systemImage: "checkmark.circle.fill") {
                            Text("解約済み")
                        }
                    }
                }
                Section {
                    step(systemImage: "2.circle") {
                        Button("アカウントを削除", role: .destructive, action: actions.proceedToDeletion)
                            .buttonStyle(.borderless)
                            .accessibilityIdentifier("account-deletion-guide-delete")
                    }
                }
            }
            .navigationTitle("アカウントの削除")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("キャンセル", action: actions.cancel)
                }
            }
            .manageSubscriptionsSheet(isPresented: $showsManageSubscriptions)
            .onChange(of: showsManageSubscriptions) { _, shows in
                guard !shows else { return }
                Task { guide = await actions.reread(guide) }
            }
        }
    }

    init(guide: AccountDeletionGuide, actions: Actions) {
        self.actions = actions
        _guide = State(initialValue: guide)
    }

    struct Actions {
        let reread: (AccountDeletionGuide) async -> AccountDeletionGuide
        let openedManageSubscriptions: () async -> Void
        let proceedToDeletion: () -> Void
        let cancel: () -> Void
    }

    @State private var guide: AccountDeletionGuide
    @State private var showsManageSubscriptions = false

    private func step(systemImage: String, @ViewBuilder content: () -> some View) -> some View {
        Label {
            content()
        } icon: {
            Image(systemName: systemImage)
                .foregroundStyle(.tint)
        }
    }
}
