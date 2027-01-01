#if DEBUG
    struct UITestLaunchValues: Equatable {
        let account: Account
        let appleSignIn: AppleSignIn
        let api: API
        let healthAuthorization: HealthAuthorization
        let healthResponds: Bool
        let healthLatestKilograms: Double?
        let healthWriteAuthorized: Bool
        let pickedPhotos: PickedPhotos?
        let lockoutDefaultsName: String?
        let composerDraftsName: String?
        let now: String?
        let dayPassesOnReturn: Bool
        let cacheHoldsRecords: Bool
        let mealReminderNotified: Bool
        let weightReminderNotified: Bool
        let listingReplyLineCount: Int?
        let deviceBoundaries: DeviceBoundaries

        var environment: [String: String] {
            var environment = pickedPhotos?.environment ?? [:]
            environment["UI_TEST_ACCOUNT"] = account.rawValue
            environment["UI_TEST_APPLE_SIGN_IN"] = appleSignIn.rawValue
            environment["UI_TEST_API"] = api.rawValue
            environment["UI_TEST_HEALTH_AUTHORIZATION"] = healthAuthorization.rawValue
            environment["UI_TEST_HEALTH"] = healthResponds ? nil : "unresponsive"
            environment["UI_TEST_HEALTH_LATEST_KG"] = healthLatestKilograms.map { String($0) }
            environment["UI_TEST_HEALTH_WRITE"] = healthWriteAuthorized ? "authorized" : "denied"
            environment["UI_TEST_LOCKOUT_DEFAULTS"] = lockoutDefaultsName
            environment["UI_TEST_COMPOSER_DRAFTS"] = composerDraftsName
            environment["UI_TEST_NOW"] = now
            environment["UI_TEST_DAY_PASSES_ON_RETURN"] = dayPassesOnReturn ? "1" : nil
            environment["UI_TEST_CACHE_HOLDS_RECORDS"] = cacheHoldsRecords ? "1" : nil
            environment["UI_TEST_MEAL_REMINDER_NOTIFIED"] = mealReminderNotified ? "1" : nil
            environment["UI_TEST_WEIGHT_REMINDER_NOTIFIED"] = weightReminderNotified ? "1" : nil
            environment["UI_TEST_LISTING_REPLY_LINE_COUNT"] = listingReplyLineCount.map {
                String($0)
            }
            environment["UI_TEST_DEVICE_BOUNDARIES"] = deviceBoundaries == .live ? "live" : nil
            return environment
        }

        struct PickedPhotos: Equatable {
            let source: Source
            var loadingSeconds: Double = 0

            enum Source: Equatable {
                case solidColors(count: Int)
                case files([String])
                case takenAt(exifDateTimes: [String])
            }
        }

        enum DeviceBoundaries {
            case substituted
            case live
        }

        enum HealthAuthorization: String {
            case notYetRequested = "not-yet-requested"
            case alreadyRequested = "already-requested"
        }

        enum Account: String {
            case signedOut = "signed-out"
            case signedIn = "signed-in"
            case signedInFetching = "signed-in-fetching"
            case signInAgain = "sign-in-again"
            case signInAgainWithPendingWrites = "sign-in-again-with-pending-writes"
        }

        enum AppleSignIn: String {
            case succeeded
            case cancelled
            case failed
        }

        enum API: String {
            case online
            case offline
            case weightRecords = "weight-records"
            case previousDay = "previous-day"
            case previousDayPushOffline = "previous-day-push-offline"
            case previousDayPushRejected = "previous-day-push-rejected"
            case weightScreen = "weight-screen"
            case weightScreenPushRejected = "weight-screen-push-rejected"
            case dayRing = "day-ring"
            case unevenDays = "uneven-days"
            case mealEstimation = "meal-estimation"
            case mealEstimationRetry = "meal-estimation-retry"
            case mealEstimationRetryLimited = "meal-estimation-retry-limited"
            case mealFeedback = "meal-feedback"
            case amountQuestion = "amount-question"
            case mealEdit = "meal-edit"
            case mealNutritionLabel = "meal-nutrition-label"
            case mealIngredientEdit = "meal-ingredient-edit"
            case conversation
            case photoConversation = "photo-conversation"
            case mealCorrection = "meal-correction"
            case personalNotes = "personal-notes"
            case personalNotesAtTotalLength = "personal-notes-at-total-length"
            case accountDeletionRateLimited = "account-deletion-rate-limited"
            case appBuildUnsupported = "app-build-unsupported"
            case goalSetup = "goal-setup"
            case goalSetupMissingValues = "goal-setup-missing-values"
            case weeklyReview = "weekly-review"
            case weeklyReviewMissingMeal = "weekly-review-missing-meal"
            case goalAchieved = "goal-achieved"
            case appStoreRating = "app-store-rating"
            case subscriptionExpired = "subscription-expired"
            case subscriptionExpiredTokenPending = "subscription-expired-token-pending"
            case usualDishes = "usual-dishes"
            case usualDishesPushOffline = "usual-dishes-push-offline"
            case usualDishesSubscriptionExpired = "usual-dishes-subscription-expired"
            case usualDishesLearning = "usual-dishes-learning"
            case listingSample = "listing-sample"
            case listingSamplePhotoEstimated = "listing-sample-photo-estimated"
            case listingSampleNutritionLabel = "listing-sample-nutrition-label"
            case listingSampleTextMeal = "listing-sample-text-meal"
            case listingSampleShopAdvice = "listing-sample-shop-advice"
            case listingSampleBeforeDinner = "listing-sample-before-dinner"
            case listingSampleBeforeWeighing = "listing-sample-before-weighing"
            case listingSampleBeforeGoal = "listing-sample-before-goal"
            case listingSampleOnClockDay = "listing-sample-on-clock-day"
        }
    }

    extension UITestLaunchValues {
        init?(environment: [String: String]) {
            guard let account = environment["UI_TEST_ACCOUNT"].flatMap(Account.init(rawValue:))
            else {
                return nil
            }
            self.init(
                account: account,
                appleSignIn: environment["UI_TEST_APPLE_SIGN_IN"].flatMap(
                    AppleSignIn.init(rawValue:)) ?? .succeeded,
                api: environment["UI_TEST_API"].flatMap(API.init(rawValue:)) ?? .online,
                healthAuthorization: environment["UI_TEST_HEALTH_AUTHORIZATION"].flatMap(
                    HealthAuthorization.init(rawValue:)) ?? .alreadyRequested,
                healthResponds: environment["UI_TEST_HEALTH"] != "unresponsive",
                healthLatestKilograms: environment["UI_TEST_HEALTH_LATEST_KG"].flatMap(Double.init),
                healthWriteAuthorized: environment["UI_TEST_HEALTH_WRITE"] != "denied",
                pickedPhotos: PickedPhotos(environment: environment),
                lockoutDefaultsName: environment["UI_TEST_LOCKOUT_DEFAULTS"],
                composerDraftsName: environment["UI_TEST_COMPOSER_DRAFTS"],
                now: environment["UI_TEST_NOW"],
                dayPassesOnReturn: environment["UI_TEST_DAY_PASSES_ON_RETURN"] != nil,
                cacheHoldsRecords: environment["UI_TEST_CACHE_HOLDS_RECORDS"] != nil,
                mealReminderNotified: environment["UI_TEST_MEAL_REMINDER_NOTIFIED"] != nil,
                weightReminderNotified: environment["UI_TEST_WEIGHT_REMINDER_NOTIFIED"] != nil,
                listingReplyLineCount: environment["UI_TEST_LISTING_REPLY_LINE_COUNT"].flatMap(
                    Int.init),
                deviceBoundaries: environment["UI_TEST_DEVICE_BOUNDARIES"] == "live"
                    ? .live : .substituted)
        }
    }

    extension UITestLaunchValues.PickedPhotos {
        fileprivate var environment: [String: String] {
            var environment = [
                "UI_TEST_PICKED_PHOTOS_LOADING_SECONDS": String(loadingSeconds)
            ]
            switch source {
            case .solidColors(let count):
                environment["UI_TEST_PICKED_PHOTOS"] = String(count)
            case .files(let paths):
                environment["UI_TEST_PICKED_PHOTO_FILES"] = paths.joined(separator: "\n")
            case .takenAt(let exifDateTimes):
                environment["UI_TEST_PICKED_PHOTOS_TAKEN_AT"] =
                    exifDateTimes.joined(separator: ",")
            }
            return environment
        }

        fileprivate init?(environment: [String: String]) {
            let source: Source
            if let files = environment["UI_TEST_PICKED_PHOTO_FILES"] {
                source = .files(files.split(separator: "\n").map(String.init))
            } else if let takenAt = environment["UI_TEST_PICKED_PHOTOS_TAKEN_AT"] {
                source = .takenAt(exifDateTimes: takenAt.split(separator: ",").map(String.init))
            } else if let count = environment["UI_TEST_PICKED_PHOTOS"].flatMap(Int.init) {
                source = .solidColors(count: count)
            } else {
                return nil
            }
            self.init(
                source: source,
                loadingSeconds: environment["UI_TEST_PICKED_PHOTOS_LOADING_SECONDS"].flatMap(
                    Double.init) ?? 0)
        }
    }
#endif
