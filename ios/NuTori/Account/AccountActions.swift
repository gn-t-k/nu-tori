import NuToriCore

struct AccountActions {
    let signedInAccountId: () async -> String?
    let turnOnUsageData: () async -> Void
    let turnOffUsageData: () async -> Void
    let setShowsMealFeedback: (Bool) async -> Void
    let setRemindsMeals: (Bool) async -> Void
    let setRemindsWeight: (Bool) async -> Void
    let performPersonalNoteEdit: (UserEdit) async -> UserEdit.Outcome
    let signOut: () async -> Void
    let hasPendingWrites: () async -> Bool
    let deleteAccount: () async -> AccountDeletionFailure?
    let notificationPermission: () async -> NotificationPermission
    let openedNotificationSettings: () async -> Void
    let autoRenewal: () async -> SubscriptionPurchases.AutoRenewal
    let accountDeletionGuide: () async -> AccountDeletionGuide?
    let rereadAccountDeletionGuide: (AccountDeletionGuide) async -> AccountDeletionGuide
    let openedAccountDeletionGuide: () async -> Void
    let openedManageSubscriptions: () async -> Void
}
