#if DEBUG
    import Testing

    @testable import NuTori

    @MainActor
    @Suite("UI テストの起動の値")
    struct UITestLaunchValuesTests {
        @MainActor
        @Suite("どの値も既定と違うとき")
        struct EveryValue {
            let values = UITestLaunchValues(
                account: .signInAgainWithPendingWrites, appleSignIn: .cancelled,
                api: .mealEstimation, healthAuthorization: .notYetRequested, healthResponds: false,
                healthLatestKilograms: 71.25, healthWriteAuthorized: false,
                pickedPhotos: UITestLaunchValues.PickedPhotos(
                    source: .solidColors(count: 3), loadingSeconds: 5),
                lockoutDefaultsName: "lockout", composerDraftsName: "drafts",
                now: "2026-10-05T06:30", dayPassesOnReturn: true, cacheHoldsRecords: true,
                mealReminderNotified: true, weightReminderNotified: true,
                listingReplyLineCount: 8, deviceBoundaries: .live)

            @Test("Mac の道具と同じ名前と値の環境変数で渡すこと")
            func writesEnvironment() {
                #expect(
                    values.environment == [
                        "UI_TEST_ACCOUNT": "sign-in-again-with-pending-writes",
                        "UI_TEST_APPLE_SIGN_IN": "cancelled",
                        "UI_TEST_API": "meal-estimation",
                        "UI_TEST_HEALTH_AUTHORIZATION": "not-yet-requested",
                        "UI_TEST_HEALTH": "unresponsive",
                        "UI_TEST_HEALTH_LATEST_KG": "71.25",
                        "UI_TEST_HEALTH_WRITE": "denied",
                        "UI_TEST_PICKED_PHOTOS": "3",
                        "UI_TEST_PICKED_PHOTOS_LOADING_SECONDS": "5.0",
                        "UI_TEST_LOCKOUT_DEFAULTS": "lockout",
                        "UI_TEST_COMPOSER_DRAFTS": "drafts",
                        "UI_TEST_NOW": "2026-10-05T06:30",
                        "UI_TEST_DAY_PASSES_ON_RETURN": "1",
                        "UI_TEST_CACHE_HOLDS_RECORDS": "1",
                        "UI_TEST_MEAL_REMINDER_NOTIFIED": "1",
                        "UI_TEST_WEIGHT_REMINDER_NOTIFIED": "1",
                        "UI_TEST_LISTING_REPLY_LINE_COUNT": "8",
                        "UI_TEST_DEVICE_BOUNDARIES": "live",
                    ])
            }

            @Test("渡した環境変数から、同じ値に戻ること")
            func readsBack() {
                #expect(UITestLaunchValues(environment: values.environment) == values)
            }
        }

        @MainActor
        @Suite("アカウントと時計だけを渡したとき")
        struct AccountAndNow {
            let values = UITestLaunchValues(environment: [
                "UI_TEST_ACCOUNT": "signed-in", "UI_TEST_NOW": "2026-10-05T06:30",
            ])

            @Test("ほかは既定の値になること")
            func fallsBackToDefaults() {
                #expect(
                    values
                        == UITestLaunchValues(
                            account: .signedIn, appleSignIn: .succeeded, api: .online,
                            healthAuthorization: .alreadyRequested, healthResponds: true,
                            healthLatestKilograms: nil, healthWriteAuthorized: true,
                            pickedPhotos: nil, lockoutDefaultsName: nil, composerDraftsName: nil,
                            now: "2026-10-05T06:30", dayPassesOnReturn: false,
                            cacheHoldsRecords: false, mealReminderNotified: false,
                            weightReminderNotified: false,
                            listingReplyLineCount: nil, deviceBoundaries: .substituted))
            }
        }

        @MainActor
        @Suite("選んだ写真をファイルで渡したとき")
        struct PhotoFiles {
            let photos = UITestLaunchValues(environment: [
                "UI_TEST_ACCOUNT": "signed-in", "UI_TEST_PICKED_PHOTO_FILES": "/a b.jpg\n/c.jpg",
            ])?.pickedPhotos

            @Test("1行を1枚として読むこと")
            func readsPaths() {
                #expect(
                    photos
                        == UITestLaunchValues.PickedPhotos(source: .files(["/a b.jpg", "/c.jpg"])))
            }
        }

        @MainActor
        @Suite("選んだ写真を撮った時刻で渡したとき")
        struct PhotosTakenAt {
            let photos = UITestLaunchValues(environment: [
                "UI_TEST_ACCOUNT": "signed-in",
                "UI_TEST_PICKED_PHOTOS_TAKEN_AT": "2026:10:04 12:10:00,2026:10:04 19:30:00",
            ])?.pickedPhotos

            @Test("カンマで分けた時刻ごとに1枚として読むこと")
            func readsTakenAt() {
                #expect(
                    photos
                        == UITestLaunchValues.PickedPhotos(
                            source: .takenAt(exifDateTimes: [
                                "2026:10:04 12:10:00", "2026:10:04 19:30:00",
                            ])))
            }
        }

        @MainActor
        @Suite("アカウントを渡さないとき")
        struct WithoutAccount {
            @Test("UI テストの起動にしないこと")
            func isNotUITestLaunch() {
                #expect(UITestLaunchValues(environment: ["UI_TEST_API": "online"]) == nil)
            }
        }
    }
#endif
