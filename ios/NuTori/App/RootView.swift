import NuToriCore
import SwiftUI

struct RootView: View {
    let model: RootModel
    let timelineCache: TimelineCache
    let appLockout: AppLockout
    let camera: any CameraHardware

    var body: some View {
        // 締め出されたら、上に重ねずに画面ごと替える。重ねると、開いていたシートや確かめのダイアログが上に残って押せてしまう。
        ZStack {
            if appLockout.isLockedOut {
                AppLockoutScreenContainer()
            } else {
                content
            }
        }
        .task {
            openPendingQuickStart()
            await model.open()
        }
        .onOpenURL { url in
            guard let start = QuickStart(url: url) else { return }
            model.open(start)
        }
        .onReceive(NotificationCenter.default.publisher(for: QuickStartStore.changed)) { _ in
            Task { @MainActor in
                openPendingQuickStart()
            }
        }
        .onChange(of: scenePhase) { _, phase in
            switch phase {
            case .background:
                model.noteAppBackgrounded()
                let unfinished = model.composerDraft.noteAppBackgrounded()
                Task { await BackgroundTime.keep(named: "ComposerDraft", while: unfinished) }
                Task {
                    guard let following = await model.followEstimationWhileClosed() else { return }
                    await BackgroundTime.keep(named: "EstimationFollowUp", while: following)
                }
            case .active:
                openPendingQuickStart()
                model.noteAppActive()
                Task { await model.reopenIfSignedIn() }
            case .inactive:
                break
            @unknown default:
                break
            }
        }
    }

    @Environment(\.scenePhase) private var scenePhase

    private var isShowingTermsAgreementSheet: Binding<Bool> {
        Binding(
            get: { model.termsAgreementSheet != nil },
            set: { _ in }
        )
    }

    private var photoSelection: MealPhotoSelection {
        #if DEBUG
            if let picked = UITestLaunch.current?.pickedPhotos {
                return .fixed(
                    photoCount: picked.count,
                    load: {
                        try? await Task.sleep(for: .seconds(picked.loadingSeconds))
                        return picked.jpegs.map(PhotoMetadata.mealPhotoOriginal(readingExifOf:))
                    })
            }
        #endif
        return .picker
    }

    private var paywallStorefront: PaywallStorefront {
        #if DEBUG
            if let launch = UITestLaunch.current, launch.deviceBoundaries == .substituted {
                let store = launch.subscriptionStore
                return .fixed(purchase: { store.purchaseMonthly(appAccountToken: $0) })
            }
        #endif
        return .storeKit
    }

    private func openPendingQuickStart() {
        guard let start = QuickStartStore.take() else { return }
        model.open(start)
    }

    @ViewBuilder private var content: some View {
        switch model.screen {
        case .opening:
            Color(.systemGroupedBackground)
                .ignoresSafeArea()
        case .signIn(let prompt, let status):
            SignInView(prompt: prompt, status: status) { result in
                Task { await model.signIn(with: result) }
            }
        case .loadingTimeline, .timeline:
            TimelineScreenContainer(
                cache: timelineCache,
                clock: model.clock,
                rejectedLines: model.rejectedLines,
                pendingAppearance: model.pendingAppearance,
                capture: { await model.capture($0) },
                reminderLanding: model.reminderLanding,
                noteReminderLanded: { model.noteReminderLanded() },
                quickStart: model.quickStart,
                reminderHistory: model.reminderHistory,
                noteQuickStarted: { model.noteQuickStarted() },
                requestNotificationPermission: {
                    await model.requestNotificationPermissionAfterRecorded()
                },
                prepareWeightEntry: { await model.prepareWeightEntry() },
                performEdit: { await model.perform($0) },
                replyStreams: model.replyStreams,
                goalSetup: model.goalSetup,
                accountActions: AccountActions(
                    signedInAccountId: { await model.signedInAccountId() },
                    turnOnUsageData: { await model.turnOnUsageData() },
                    turnOffUsageData: { await model.turnOffUsageData() },
                    setShowsMealFeedback: { _ = await model.perform(.setShowsMealFeedback($0)) },
                    setRemindsMeals: { _ = await model.perform(.setRemindsMeals($0)) },
                    setRemindsWeight: { _ = await model.perform(.setRemindsWeight($0)) },
                    performPersonalNoteEdit: { await model.perform($0) },
                    signOut: { await model.signOut() },
                    hasPendingWrites: { await model.hasPendingWrites() },
                    deleteAccount: { await model.deleteAccount() },
                    notificationPermission: { await model.notificationPermission() },
                    openedNotificationSettings: {
                        await model.capture(.notificationSettingsOpened)
                    },
                    autoRenewal: { await model.subscriptionPurchases.autoRenewal() },
                    accountDeletionGuide: { await model.accountDeletionGuide() },
                    rereadAccountDeletionGuide: { await model.rereadAccountDeletionGuide($0) },
                    openedAccountDeletionGuide: {
                        await model.capture(.accountDeletionGuideOpened)
                    },
                    openedManageSubscriptions: {
                        await model.capture(.manageSubscriptionsOpened)
                    }
                ),
                paywallActions: PaywallActions(
                    purchases: model.subscriptionPurchases,
                    capture: { await model.capture($0) },
                    storefront: paywallStorefront
                ),
                mealActions: MealActions(
                    camera: camera,
                    photoSelection: photoSelection,
                    loadPhoto: { mealId, photoId in
                        guard
                            let file = await model.mealPhotoFile(mealId: mealId, photoId: photoId)
                        else {
                            return nil
                        }
                        return await MealPhotoImage.thumbnail(at: file, maxPixelSize: 900)
                    }
                ),
                composerDraft: model.composerDraft,
                holdsMealOriginals: { await model.holdsMealOriginals($0) }
            )
            .sheet(isPresented: isShowingTermsAgreementSheet) {
                TermsAgreementSheetView(progress: .ready) { await model.agreeToTerms() }
                    .task { await model.termsAgreementSheetPresented() }
            }
        }
    }
}
