#if DEBUG
    import Foundation
    import NuToriCore
    import SwiftUI

    #Preview("状態ごと", arguments: AccountScreen.Sample.allCases) { sample in
        // シートに載せると、出てくる途中の動きを描いてしまう
        NavigationStack {
            AccountScreen(
                subscription: AccountScreen.SubscriptionSample.freeTrial.row,
                deletionMessage: AccountScreen.SubscriptionSample.freeTrial.deletionMessage,
                openPaywall: {},
                personalNotes: .sample,
                remembering: RememberingSetting(nil),
                missingMealQuestions: [],
                showsMealFeedback: sample != .notShowingMealFeedback,
                remindsMeals: sample != .notRemindingMeals,
                remindsWeight: sample != .notRemindingWeight,
                sendsUsageData: sample.sendsUsageData,
                cameraAccess: sample.cameraAccess,
                notificationPermission: sample.notificationPermission,
                deletion: sample.deletion,
                signOutStep: sample.signOutStep,
                appVersion: "1.0",
                appBuild: 53,
                actions: .noop,
                onClose: {}
            )
        }
    }

    #Preview("サブスクリプションの行", arguments: AccountScreen.SubscriptionSample.allCases) { sample in
        NavigationStack {
            AccountScreen(
                subscription: sample.row,
                deletionMessage: sample.deletionMessage,
                openPaywall: {},
                personalNotes: .sample,
                remembering: RememberingSetting(nil),
                missingMealQuestions: [],
                showsMealFeedback: true,
                remindsMeals: true,
                remindsWeight: true,
                sendsUsageData: true,
                cameraAccess: .permitted,
                notificationPermission: .permitted,
                deletion: .idle,
                signOutStep: .idle,
                appVersion: "1.0",
                appBuild: 53,
                actions: .noop,
                onClose: {}
            )
        }
    }

    extension AccountScreen {
        fileprivate enum SubscriptionSample: CaseIterable {
            case freeTrial
            case subscribed
            case cancelled
            case expired
            case testUser
            case notArrived

            var row: AccountSubscriptionRow? {
                standing.map {
                    AccountSubscriptionRow(
                        standing: $0, autoRenewal: self == .cancelled ? .off : .on,
                        timeZone: Self.tokyo)
                }
            }

            var deletionMessage: String {
                AccountDeletionConfirmation.message(standing: standing)
            }

            private static let tokyo = TimeZone(identifier: "Asia/Tokyo")!

            private var standing: SubscriptionStanding? {
                let periodEndsAt = CalendarDay.sampleToday.advanced(by: 30).noon(in: Self.tokyo)
                return switch self {
                case .freeTrial:
                    .freeTrial(lastDay: CalendarDay.sampleToday.advanced(by: 9), remainingDays: 10)
                case .subscribed, .cancelled:
                    .subscribed(plan: .monthly, periodEndsAt: periodEndsAt, endsAt: periodEndsAt)
                case .expired: .expired
                case .testUser: .testUser
                case .notArrived: nil
                }
            }
        }

        fileprivate enum Sample: CaseIterable {
            case sendingUsageData
            case notSendingUsageData
            case notShowingMealFeedback
            case notRemindingMeals
            case notRemindingWeight
            case deleting
            case deletionUnreachable
            case deletionRetryLater
            case checkingPendingWrites
            case signOutConfirming
            case signingOut
            case cameraNotPermitted
            case cameraNotYetRequested
            case notificationsNotPermitted
            case notificationsNotYetRequested
            case notificationsReading

            var sendsUsageData: Bool {
                switch self {
                case .notSendingUsageData: false
                case .sendingUsageData, .notShowingMealFeedback, .notRemindingMeals,
                    .notRemindingWeight, .deleting,
                    .deletionUnreachable,
                    .deletionRetryLater,
                    .checkingPendingWrites, .signOutConfirming, .signingOut, .cameraNotPermitted,
                    .cameraNotYetRequested,
                    .notificationsNotPermitted,
                    .notificationsNotYetRequested, .notificationsReading:
                    true
                }
            }

            var cameraAccess: CameraAccess {
                switch self {
                case .sendingUsageData, .notSendingUsageData, .notShowingMealFeedback,
                    .notRemindingMeals, .notRemindingWeight, .deleting,
                    .deletionUnreachable,
                    .deletionRetryLater, .checkingPendingWrites, .signOutConfirming, .signingOut,
                    .notificationsNotPermitted, .notificationsNotYetRequested,
                    .notificationsReading:
                    .permitted
                case .cameraNotPermitted: .notPermitted
                case .cameraNotYetRequested: .notYetRequested
                }
            }

            var notificationPermission: NotificationPermission? {
                switch self {
                case .sendingUsageData, .notSendingUsageData, .notShowingMealFeedback,
                    .notRemindingMeals, .notRemindingWeight, .deleting,
                    .deletionUnreachable,
                    .deletionRetryLater, .checkingPendingWrites, .signOutConfirming, .signingOut,
                    .cameraNotPermitted,
                    .cameraNotYetRequested:
                    .permitted
                case .notificationsNotPermitted: .notPermitted
                case .notificationsNotYetRequested: .notYetRequested
                case .notificationsReading: nil
                }
            }

            var deletion: AccountScreen.Deletion {
                switch self {
                case .sendingUsageData, .notSendingUsageData, .notShowingMealFeedback,
                    .notRemindingMeals, .notRemindingWeight, .cameraNotPermitted,
                    .cameraNotYetRequested, .notificationsNotPermitted,
                    .notificationsNotYetRequested,
                    .notificationsReading, .checkingPendingWrites, .signOutConfirming, .signingOut:
                    .idle
                case .deleting: .deleting
                case .deletionUnreachable: .failed(.unreachable)
                case .deletionRetryLater: .failed(.retryLater)
                }
            }

            var signOutStep: AccountScreen.SignOutStep {
                switch self {
                case .sendingUsageData, .notSendingUsageData, .notShowingMealFeedback,
                    .notRemindingMeals, .notRemindingWeight, .deleting,
                    .deletionUnreachable,
                    .deletionRetryLater, .cameraNotPermitted, .cameraNotYetRequested,
                    .notificationsNotPermitted, .notificationsNotYetRequested,
                    .notificationsReading:
                    .idle
                case .checkingPendingWrites: .checkingPendingWrites
                case .signOutConfirming: .confirming
                case .signingOut: .signingOut
                }
            }
        }
    }
#endif
