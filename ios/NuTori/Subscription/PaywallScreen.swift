import Foundation
import NuToriCore
import StoreKit
import SwiftUI

struct PaywallScreen: View {
    let content: PaywallContent
    let storefront: PaywallStorefront
    let purchaseToken: PaywallSession.PurchaseToken
    let message: String?
    let purchaseCompleted: (AppStorePurchaseAttempt) async -> Void
    let purchaseFailed: () -> Void
    let restore: () async -> Void
    let onClose: () -> Void

    var body: some View {
        NavigationStack {
            storefrontView
                .safeAreaInset(edge: .top, spacing: 0) {
                    if let message {
                        Text(message)
                            .font(.footnote)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .padding()
                            .background(.bar)
                            .accessibilityIdentifier("paywall-message")
                    }
                }
                .toolbar {
                    ToolbarItem(placement: .topBarLeading) {
                        Button("購入を復元") {
                            Task {
                                isRestoring = true
                                await restore()
                                isRestoring = false
                            }
                        }
                        .disabled(isRestoring)
                    }
                    ToolbarItem(placement: .cancellationAction) {
                        Button("閉じる", action: onClose)
                    }
                }
        }
    }

    @State private var isRestoring = false

    // `SubscriptionStoreView` は、最初に作ったときの購入の選択肢の閉包を持ち続けることがあり、トークンを受け取る前に作ると、トークンの無い購入になる（#1025）。
    @ViewBuilder private var storefrontView: some View {
        switch purchaseToken {
        case .requesting:
            ScrollView {
                marketing
                ProgressView()
                    .accessibilityIdentifier("paywall-loading")
            }
        case .issued(let token):
            switch storefront {
            case .storeKit:
                store(appAccountToken: token)
            #if DEBUG
                case .fixed(let purchase):
                    fixedStore(appAccountToken: token, purchase: purchase)
            #endif
            }
        case .unavailable:
            ScrollView { marketing }
        }
    }

    private func store(appAccountToken: UUID) -> some View {
        SubscriptionStoreView(productIDs: SubscriptionProduct.ids.keys.sorted()) {
            marketing
        }
        .subscriptionStoreButtonLabel(.multiline)
        .storeButton(.visible, for: .policies)
        .subscriptionStorePolicyDestination(url: PublicPages.terms, for: .termsOfService)
        .subscriptionStorePolicyDestination(url: PublicPages.privacyPolicy, for: .privacyPolicy)
        .storeButton(.hidden, for: .restorePurchases, .cancellation)
        .inAppPurchaseOptions { _ in [.appAccountToken(appAccountToken)] }
        .onInAppPurchaseCompletion { _, result in
            switch result {
            case .success(let purchaseResult):
                await purchaseCompleted(AppStorePurchaseAttempt(purchaseResult))
            case .failure:
                purchaseFailed()
            }
        }
    }

    #if DEBUG
        private func fixedStore(
            appAccountToken: UUID,
            purchase: @escaping (_ appAccountToken: UUID) async -> AppStorePurchaseAttempt
        ) -> some View {
            ScrollView {
                marketing
                Button("月額で始める") {
                    Task { await purchaseCompleted(await purchase(appAccountToken)) }
                }
                .buttonStyle(.borderedProminent)
                .accessibilityIdentifier("paywall-purchase")
            }
        }
    #endif

    private var marketing: some View {
        VStack(alignment: .leading, spacing: 24) {
            VStack(alignment: .leading, spacing: 12) {
                Text(content.headline)
                    .font(.headline)
                VStack(alignment: .leading, spacing: 8) {
                    ForEach(PaywallContent.features, id: \.self) { feature in
                        Label(feature, systemImage: "checkmark")
                            .font(.subheadline)
                    }
                }
                Text(PaywallContent.keepsWithoutSubscription)
                    .font(.footnote)
                    .foregroundStyle(.secondary)
            }
            summary
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding()
    }

    /// 特商法 12 条の 6 の最終確認画面に当たる見込みのまとめ（#593）
    private var summary: some View {
        VStack(alignment: .leading, spacing: 8) {
            if let paymentStart = content.paymentStart {
                summaryItem("支払いが始まる日") { Text(paymentStart) }
            }
            summaryItem("自動更新") {
                Text(PaywallContent.renewal)
                ForEach(content.renewalSchedule, id: \.self) { BulletLine(text: $0) }
            }
            summaryItem("解約の方法") { Text(PaywallContent.cancellation) }
            Link("特定商取引法に基づく表記", destination: PublicPages.legal)
                .font(.footnote)
        }
    }

    private func summaryItem(_ title: String, @ViewBuilder value: () -> some View) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(title)
                .font(.footnote.weight(.semibold))
            Group(content: value)
                .font(.footnote)
                .foregroundStyle(.secondary)
        }
    }
}
