#if DEBUG
    import NuToriCore

    extension AccountActions {
        static var noop: AccountActions {
            AccountActions(
                signedInAccountId: { nil },
                turnOnUsageData: {},
                turnOffUsageData: {},
                setShowsMealFeedback: { _ in },
                setRemindsMeals: { _ in },
                setRemindsWeight: { _ in },
                performPersonalNoteEdit: { _ in .written(recordCount: 1) },
                signOut: {},
                hasPendingWrites: { false },
                deleteAccount: { nil },
                notificationPermission: { .permitted },
                openedNotificationSettings: {},
                autoRenewal: { .unknown },
                accountDeletionGuide: { nil },
                rereadAccountDeletionGuide: { $0 },
                openedAccountDeletionGuide: {},
                openedManageSubscriptions: {}
            )
        }
    }
#endif
