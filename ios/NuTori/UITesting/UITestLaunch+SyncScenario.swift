#if DEBUG
    import Foundation
    import NuToriAPI
    import NuToriCore

    extension UITestLaunch {
        func syncScenario() -> FakeSyncServer.Scenario {
            let today = TimelineDayText.startedOn(for: clock.today())
            if values.account == .signedInFetching {
                return .init(records: [], startedOn: today, pull: .hangs)
            }
            switch values.api {
            case .online:
                return .init(records: [], startedOn: today)
            case .offline:
                return .init(records: [], startedOn: today, connection: .offline)
            case .appBuildUnsupported:
                return .init(records: [], startedOn: today, connection: .appBuildUnsupported)
            case .weightRecords:
                return .init(
                    records: [
                        todaysManualWeight,
                        tomorrowsImportedWeight,
                    ],
                    startedOn: today)
            case .previousDay:
                return previousDay(writePolicies: [:])
            case .previousDayPushOffline:
                return previousDay(writePolicies: [
                    RecordKindName.weightRecord.serverName: .unreachable
                ])
            case .previousDayPushRejected:
                return previousDay(writePolicies: [RecordKindName.weightRecord.serverName: .reject])
            case .weightScreen:
                return .init(
                    records: [
                        todaysManualWeight
                    ],
                    startedOn: today)
            case .weightScreenPushRejected:
                return .init(
                    records: [
                        todaysManualWeight
                    ],
                    startedOn: today,
                    writePolicies: [RecordKindName.weightRecord.serverName: .reject])
            case .dayRing:
                return dayRing()
            case .unevenDays:
                return unevenDays()
            case .mealEstimation:
                return .init(
                    records: [], startedOn: today, estimatedDishes: Self.oyakodon(mealId:),
                    mealEstimation: .afterPulls(pullsUntilMealEstimated))
            case .mealEstimationRetry:
                return mealEstimationRetry(maximumRetries: 1)
            case .mealEstimationRetryLimited:
                return mealEstimationRetry(maximumRetries: 0)
            case .mealFeedback:
                return .init(
                    records: [], startedOn: today, estimatedDishes: Self.oyakodon(mealId:),
                    mealFeedback: "親子丼は卵と鶏肉でたんぱく質がしっかりとれます。次は野菜の多い汁物が合います。")
            case .amountQuestion:
                return .init(
                    records: [Self.riceQuestion(mealId: UUID(), ingredientId: UUID(), answer: 300)],
                    startedOn: today, estimatedDishes: Self.oyakodonAskingRice(mealId:))
            case .mealEdit:
                // 推定中の食事の画面を、画面の読み取りが遅い CI でも見られるよう、推定を時刻を直すまで終えない。推定が届く時機を、テストが時刻を直す操作で決める（#513）
                return .init(
                    records: [], startedOn: today, estimatedDishes: Self.oyakodon(mealId:),
                    estimateDish: Self.reestimate(dishId:name:),
                    mealEstimation: .afterEatenAtCorrected)
            case .mealNutritionLabel:
                return .init(
                    records: [], startedOn: today,
                    estimatedDishes: Self.curryWithRetortPouchAndShopBeefBowl(mealId:))
            case .mealIngredientEdit:
                return .init(
                    records: [], startedOn: today, estimatedDishes: Self.oyakodon(mealId:),
                    estimateIngredient: { _, _, _ in .keepsWaiting })
            case .conversation:
                return .init(
                    records: [], startedOn: today, estimatedDishes: Self.oyakodon(mealId:),
                    answerSentText: Self.answer(sentText:), sentTextAnswerPulls: 5)
            case .photoConversation:
                return .init(
                    records: [], startedOn: today, estimatedDishes: Self.oyakodon(mealId:),
                    answerPhotos: { caption in
                        caption == "どれがいいかな？" ? "焼き魚の定食がよさそうです。ご飯を小盛りにすると、夜にもゆとりが残ります。" : nil
                    })
            case .mealCorrection:
                return mealCorrection()
            case .personalNotes:
                return .init(
                    records: [], startedOn: today,
                    answerSentText: { body in
                        Self.personalNoteTalks[body].map { .reply($0.reply) }
                    },
                    readPersonalNote: { Self.personalNoteTalks[$0]?.finding })
            case .personalNotesAtTotalLength:
                return .init(records: Self.personalNotesAtTotalLength, startedOn: today)
            case .goalSetup:
                return .init(
                    records: [todaysManualWeight], startedOn: today,
                    estimatedDishes: Self.oyakodon(mealId:),
                    answerSentText: Self.answer(sentText:),
                    goalSetup: goalSetupAnswers(
                        today: today, expenditureSource: .backCalculated, ease: nil))
            case .goalSetupMissingValues:
                return .init(
                    records: [], startedOn: today,
                    goalSetup: goalSetupAnswers(
                        today: today, expenditureSource: .formula, ease: nil))
            case .weeklyReview:
                return weeklyReview(.reviewed, missingMealQuestion: nil)
            case .weeklyReviewMissingMeal:
                return weeklyReview(.reviewed, missingMealQuestion: missingLunchQuestion)
            case .goalAchieved:
                return weeklyReview(.achieved, missingMealQuestion: nil)
            case .appStoreRating:
                return weeklyReview(.reviewed, missingMealQuestion: nil, mealDayCount: 5)
            case .subscriptionExpired:
                return subscriptionExpired(appAccountToken: .issues)
            case .subscriptionExpiredTokenPending:
                return subscriptionExpired(appAccountToken: .hangs)
            case .usualDishes:
                return usualDishesScenario()
            case .usualDishesPushOffline:
                return usualDishesScenario(writePolicies: [
                    RecordKindName.meal.serverName: .unreachable
                ])
            case .usualDishesSubscriptionExpired:
                return usualDishesScenario(subscriptionExpired: true)
            case .usualDishesLearning:
                return usualDishesLearningScenario()
            case .listingSample:
                return listingSampleScenario(.waitsForCorrection)
            case .listingSamplePhotoEstimated:
                return listingSampleScenario(.estimatesPhoto)
            case .listingSampleNutritionLabel:
                return listingSampleScenario(.estimatesNutritionLabel)
            case .listingSampleTextMeal:
                return listingSampleScenario(.estimatesText, learnsUsualDishes: true)
            case .listingSampleShopAdvice:
                return listingSampleScenario(.advisesAtShop)
            case .listingSampleBeforeDinner:
                return listingSampleScenario(
                    .waitsForCorrection, learnsUsualDishes: true, ateToday: true)
            case .listingSampleBeforeWeighing:
                return listingSampleScenario(.waitsForCorrection, weighedToday: false)
            case .listingSampleBeforeGoal:
                return listingSampleBeforeGoalScenario()
            case .listingSampleForWidget:
                return listingSampleForWidgetScenario()
            case .accountDeletionRateLimited:
                return .init(records: [], startedOn: today, accountDeletion: .rateLimited)
            }
        }

        // 画面の読み取りが遅い CI でも、推定し直しているあいだの画面を見られる回数にする
        private func mealEstimationRetry(maximumRetries: Int) -> FakeSyncServer.Scenario {
            .init(
                records: [], startedOn: TimelineDayText.startedOn(for: clock.today()),
                estimatedDishes: Self.oyakodon(mealId:), mealEstimation: .afterPulls(6),
                failedMealEstimations: 1, maximumMealEstimationRetries: maximumRetries,
                mealEstimationRetryableAt: clock.now().addingTimeInterval(600))
        }

        private func subscriptionExpired(
            appAccountToken: FakeSyncServer.AppAccountToken
        ) -> FakeSyncServer.Scenario {
            let monthlyPeriodSeconds: TimeInterval = 30 * 24 * 60 * 60
            let freeTrial = SyncedSubscriptionStatus.FreeTrial.available(
                lastDay: TimelineDayText.startedOn(for: clock.today().advanced(by: -1)))
            return .init(
                records: [.subscriptionStatus(.regular(freeTrial: freeTrial, subscription: .none))],
                startedOn: TimelineDayText.startedOn(for: clock.today().advanced(by: -30)),
                subscription: .init(
                    statusAfterLinking: .regular(
                        freeTrial: freeTrial,
                        subscription: .subscribed(
                            plan: .monthly,
                            periodEndsAt: clock.now().addingTimeInterval(monthlyPeriodSeconds),
                            billingGrace: .none))),
                appAccountToken: appAccountToken)
        }

        private static let manualId = fixedId("11111111-1111-4111-8111-111111111111")
        private static let importedId = fixedId("22222222-2222-4222-8222-222222222222")
        private static let withings = SyncedWeightRecord.Imported(
            sourceAppName: "Withings", sourceBundleId: "com.withings.wiScaleNG",
            healthKitSampleId: fixedId("33333333-3333-4333-8333-333333333333"), bodyFat: nil)

        private func previousDay(
            writePolicies: [String: FakeSyncServer.WritePolicy]
        ) -> FakeSyncServer.Scenario {
            .init(
                records: [
                    weight(
                        Self.fixedId("44444444-4444-4444-8444-444444444444"), 72.6,
                        dayOffset: -1, hour: 7, minute: 12, imported: nil)
                ],
                startedOn: TimelineDayText.startedOn(for: clock.today().advanced(by: -1)),
                writePolicies: writePolicies)
        }

        private func dayRing() -> FakeSyncServer.Scenario {
            let between = (-19 ... -1).enumerated().flatMap { index, dayOffset in
                [
                    weight(
                        Self.fixedId(String(format: "bbbbbbbb-bbbb-4bbb-8bbb-%012d", index)), 71.0,
                        dayOffset: dayOffset, hour: 7, minute: 0, imported: nil),
                    weight(
                        Self.fixedId(String(format: "bbbbbbbb-bbbb-4bbb-9bbb-%012d", index)), 71.2,
                        dayOffset: dayOffset, hour: 21, minute: 0, imported: nil),
                ]
            }
            return .init(
                records: [
                    weight(
                        Self.fixedId("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1"), 70.0, dayOffset: -21,
                        hour: 6, minute: 0, imported: nil),
                    weight(
                        Self.fixedId("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2"), 70.5, dayOffset: -21,
                        hour: 21, minute: 0, imported: nil),
                    todaysManualWeight,
                    tomorrowsImportedWeight,
                ] + between,
                startedOn: TimelineDayText.startedOn(for: clock.today().advanced(by: -21)))
        }

        nonisolated private static let goalSetupWeightTrendKilograms = 72.0
        nonisolated private static let goalSetupExpenditureKilocalories = 2250

        private func goalSetupAnswers(
            today: String, expenditureSource: GoalProposals.ExpenditureSource,
            ease: GoalEaseOptions?
        ) -> FakeSyncServer.GoalSetupAnswers {
            let clock = clock
            return FakeSyncServer.GoalSetupAnswers(
                preview: GoalSetupPreview(
                    canBackCalculate: expenditureSource == .backCalculated,
                    canOfferLoseProposals: true),
                proposals: { plan in
                    Self.goalProposals(plan, today: today, expenditureSource: expenditureSource)
                },
                assessCustomTargetWeight: { _, kilograms in
                    let trend = Self.goalSetupWeightTrendKilograms
                    let expenditure = Self.goalSetupExpenditureKilocalories
                    let difference = Int(((trend - kilograms).magnitude * 140 / 50).rounded()) * 50
                    let energy =
                        kilograms < trend ? expenditure - difference : expenditure + difference
                    return .accepted(
                        .init(
                            dailyGuide: Self.dailyGuide(energy),
                            difficulty: difference > 400
                                ? .hard : difference > 200 ? .standard : .gentle,
                            dailyGuideDifferenceKilocalories: energy - expenditure))
                },
                ease: ease,
                now: { clock.now() })
        }

        nonisolated private static func goalProposals(
            _ requested: GoalProposalsPlan, today: String,
            expenditureSource: GoalProposals.ExpenditureSource
        ) -> GoalProposals {
            let plan: GoalProposals.Plan
            switch requested {
            case .weightChange(.lose, let deadlineOn):
                plan = .weightChange(
                    .init(
                        direction: .lose, deadlineOn: deadlineOn,
                        proposals: [
                            offered(.gentle, 70.6, 2050), offered(.standard, 69.2, 1850),
                            offered(.hard, 67.8, 1650),
                        ],
                        acceptedTargetWeightRange: .init(
                            minimumKilograms: 67.8, maximumKilograms: 71.9,
                            fastestEndReason: .paceTooFast)))
            case .weightChange(.gain, let deadlineOn):
                plan = .weightChange(
                    .init(
                        direction: .gain, deadlineOn: deadlineOn,
                        proposals: [
                            offered(.gentle, 72.8, 2350), offered(.standard, 73.7, 2450),
                            offered(.hard, 74.9, 2600),
                        ],
                        acceptedTargetWeightRange: .init(
                            minimumKilograms: 72.1, maximumKilograms: 74.9,
                            fastestEndReason: .paceTooFast)))
            case .maintain:
                plan = .maintenance(
                    .init(
                        targetWeightKilograms: goalSetupWeightTrendKilograms,
                        dailyGuide: dailyGuide(goalSetupExpenditureKilocalories)))
            }
            return GoalProposals(
                startedOn: today, expenditureKilocalories: goalSetupExpenditureKilocalories,
                expenditureSource: expenditureSource,
                startingWeightTrendKilograms: goalSetupWeightTrendKilograms,
                lastWeightRecordedOn: today, plan: plan)
        }

        nonisolated private static func offered(
            _ pace: GoalProposals.Pace, _ kilograms: Double, _ energy: Int
        ) -> GoalProposals.Proposal {
            .offered(
                .init(
                    pace: pace, targetWeightKilograms: kilograms,
                    dailyGuide: dailyGuide(energy),
                    difficulty: pace,
                    dailyGuideDifferenceKilocalories: energy - goalSetupExpenditureKilocalories))
        }

        nonisolated private static func dailyGuide(_ energy: Int) -> DailyGuidePlan {
            DailyGuidePlan(
                energyKilocalories: energy, proteinGrams: 115, fatGrams: 50, carbohydrateGrams: 200)
        }

        private func unevenDays() -> FakeSyncServer.Scenario {
            let shortTalk = talk(
                sentTextId: Self.fixedId("cccccccc-cccc-4ccc-8ccc-ccccccccccc1"),
                replyId: Self.fixedId("dddddddd-dddd-4ddd-8ddd-ddddddddddd1"),
                dayOffset: -2, replyParagraphs: 3)
            let longTalk = talk(
                sentTextId: Self.fixedId("cccccccc-cccc-4ccc-8ccc-ccccccccccc2"),
                replyId: Self.fixedId("dddddddd-dddd-4ddd-8ddd-ddddddddddd2"),
                dayOffset: -1, replyParagraphs: 30)
            return .init(
                records: shortTalk + longTalk + [
                    weight(
                        Self.fixedId("eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1"), 71.0, dayOffset: 0,
                        hour: 6, minute: 0, imported: nil)
                ],
                startedOn: TimelineDayText.startedOn(for: clock.today().advanced(by: -2)))
        }

        private func talk(
            sentTextId: UUID, replyId: UUID, dayOffset: Int, replyParagraphs: Int
        ) -> [SyncChange] {
            [
                .sentText(
                    SyncedSentText(
                        id: sentTextId, body: "ここまでの食事のフィードバックをください。",
                        sentAt: date(dayOffset: dayOffset, hour: 12, minute: 0),
                        timeZone: clock.timeZone())),
                .sentTextStatus(
                    SyncedSentTextStatus(
                        sentTextId: sentTextId, classification: .conversation, reply: .replied)),
                .aiUtterance(
                    SyncedAiUtterance(
                        id: replyId,
                        body: String(
                            repeating: "今日は朝ごはんから **たんぱく質** がとれています。\n- 昼は野菜を足す\n- 夜は軽めに\n\n",
                            count: replyParagraphs),
                        sentTextId: sentTextId, mealIds: [])),
            ]
        }

        private var todaysManualWeight: SyncChange {
            weight(Self.manualId, 72.4, dayOffset: 0, hour: 7, minute: 12, imported: nil)
        }

        private var tomorrowsImportedWeight: SyncChange {
            weight(
                Self.importedId, 71.8, dayOffset: 1, hour: 8, minute: 0, imported: Self.withings)
        }

        private func weight(
            _ id: UUID, _ kilograms: Double, dayOffset: Int, hour: Int, minute: Int,
            imported: SyncedWeightRecord.Imported?
        ) -> SyncChange {
            .weightRecord(
                SyncedWeightRecord(
                    id: id, weightKilograms: kilograms,
                    measuredAt: date(dayOffset: dayOffset, hour: hour, minute: minute),
                    timeZone: clock.timeZone(), version: 1, imported: imported))
        }

        private func date(dayOffset: Int, hour: Int, minute: Int) -> Date {
            var calendar = Calendar(identifier: .gregorian)
            calendar.timeZone = clock.timeZone()
            let start = calendar.startOfDay(for: clock.now())
            guard let day = calendar.date(byAdding: .day, value: dayOffset, to: start),
                let date = calendar.date(bySettingHour: hour, minute: minute, second: 0, of: day)
            else {
                preconditionFailure("止めた時計から \(dayOffset) 日後の \(hour):\(minute) を作れない")
            }
            return date
        }

        nonisolated private static func oyakodonAskingRice(mealId: UUID) -> [SyncChange] {
            let dishes = oyakodon(mealId: mealId)
            let questions = dishes.compactMap { change -> SyncChange? in
                guard case .ingredient(let ingredient) = change, ingredient.name == "ご飯" else {
                    return nil
                }
                return riceQuestion(mealId: mealId, ingredientId: ingredient.id, answer: nil)
            }
            return dishes + questions
        }

        nonisolated private static func riceQuestion(
            mealId: UUID, ingredientId: UUID, answer grams: Double?
        ) -> SyncChange {
            .amountQuestion(
                SyncedAmountQuestion(
                    mealId: mealId, ingredientId: ingredientId, subject: "ご飯",
                    estimatedGrams: 200,
                    choices: [
                        .init(label: "軽め", grams: 150), .init(label: "ふつう", grams: 200),
                        .init(label: "大盛り", grams: 300),
                    ],
                    answer: grams.map { .init(grams: $0, rememberedNoteId: nil) }))
        }

        nonisolated private static func oyakodon(mealId: UUID) -> [SyncChange] {
            let dishId = UUID()
            return [
                .dish(
                    SyncedDish(
                        id: dishId, mealId: mealId, name: "親子丼",
                        quantity: .init(value: 1, unit: "杯", source: .estimated),
                        positionInMeal: 0, version: 1)),
                .ingredient(
                    SyncedIngredient(
                        id: UUID(), dishId: dishId, name: "鶏もも肉", quantity: 80,
                        quantitySource: .estimated, unit: "g",
                        edibleGramsPerUnit: 1, positionInDish: 0,
                        nutrientSource: .foodComposition(foodNumber: "11221"),
                        nutrients: [
                            "energy_kcal": 190, "protein_g": 16.6, "fat_g": 14.2,
                            "carbohydrate_g": 0,
                        ])),
                .ingredient(
                    SyncedIngredient(
                        id: UUID(), dishId: dishId, name: "ご飯", quantity: 200,
                        quantitySource: .estimated, unit: "g",
                        edibleGramsPerUnit: 1, positionInDish: 1,
                        nutrientSource: .foodComposition(foodNumber: "01088"),
                        nutrients: [
                            "energy_kcal": 156, "protein_g": 2.5, "fat_g": 0.3,
                            "carbohydrate_g": 37.1,
                        ])),
            ]
        }

        nonisolated private static func curryWithRetortPouchAndShopBeefBowl(mealId: UUID)
            -> [SyncChange]
        {
            let dishId = UUID()
            let shopDishId = UUID()
            return [
                .dish(
                    SyncedDish(
                        id: dishId, mealId: mealId, name: "カレーライス",
                        quantity: .init(value: 1, unit: "皿", source: .estimated),
                        positionInMeal: 0, version: 1)),
                .ingredient(
                    ingredient(
                        dishId: dishId, name: "ご飯", grams: 200, position: 0,
                        foodNumber: "01088",
                        nutrients: [
                            "energy_kcal": 156, "protein_g": 2.5, "fat_g": 0.3,
                            "carbohydrate_g": 37.1,
                        ])),
                .ingredient(
                    SyncedIngredient(
                        id: UUID(), dishId: dishId, name: "レトルトカレー", quantity: 1,
                        quantitySource: .estimated, unit: "袋",
                        edibleGramsPerUnit: 180, positionInDish: 1,
                        nutrientSource: .nutritionLabel(basisGrams: 180),
                        nutrients: [
                            "energy_kcal": 180, "protein_g": 5.4, "fat_g": 9.0,
                            "carbohydrate_g": 19.8,
                        ])),
                .dish(
                    SyncedDish(
                        id: shopDishId, mealId: mealId, name: "牛丼 並盛（見本の牛丼店）",
                        quantity: .init(value: 1, unit: "食", source: .estimated),
                        positionInMeal: 1, version: 1)),
                .ingredient(
                    SyncedIngredient(
                        id: UUID(), dishId: shopDishId, name: "牛丼 並盛", quantity: 1,
                        quantitySource: .estimated, unit: "食",
                        edibleGramsPerUnit: 1, positionInDish: 0,
                        nutrientSource: .shopPublished(
                            basisGrams: 1,
                            publication: .init(
                                shop: "見本の牛丼店",
                                tableURL: URL(string: "https://example.com/nutrition")!,
                                checkedAt: Date(timeIntervalSince1970: 1_797_735_600))),
                        nutrients: [
                            "energy_kcal": 635, "protein_g": 20.0, "fat_g": 23.0,
                            "carbohydrate_g": 86.0,
                        ])),
            ]
        }

        nonisolated private static func answer(sentText body: String) -> FakeSyncServer
            .SentTextAnswer?
        {
            switch body {
            case "ここまでの食事のフィードバックをください。":
                .reply("今日は朝ごはんから **たんぱく質** がとれています。\n- 昼は野菜を足す\n- 夜は軽めに")
            case "昼は親子丼":
                .meal(replyAsConversation: "親子丼の話ですね。卵と鶏肉でたんぱく質がとれます。")
            case "次の食事は？":
                .failsThenReply("野菜の多い定食はどうでしょう。")
            // swiftlint:disable:next no_default_in_switch - UI テストの場面は、決めた文章のほかに答えない
            default:
                nil
            }
        }

        private func mealCorrection() -> FakeSyncServer.Scenario {
            let mealId = Self.fixedId("66666666-6666-4666-8666-666666666666")
            let eatenAt = date(dayOffset: -1, hour: 19, minute: 30)
            let dishes = Self.curryWithRetortPouchAndShopBeefBowl(mealId: mealId)
            let corrections = dishes.compactMap { change -> MealCorrection? in
                guard case .dish(let dish) = change, let quantity = dish.quantity else {
                    return nil
                }
                return MealCorrection(
                    mealId: mealId, dishId: dish.id, name: dish.name,
                    change: .dishQuantity(
                        .init(unit: quantity.unit, from: quantity.value, to: quantity.value / 2)))
            }
            return .init(
                records: [
                    .meal(
                        SyncedMeal(
                            id: mealId, eatenAt: eatenAt,
                            eatenUtcOffsetSeconds: clock.timeZone().secondsFromGMT(for: eatenAt),
                            sentAt: eatenAt, sentTimeZone: clock.timeZone(),
                            entryMethod: .usualDish, photoIds: [])),
                    .mealEstimationStatus(.init(mealId: mealId, status: .estimated)),
                ] + dishes,
                startedOn: TimelineDayText.startedOn(for: clock.today().advanced(by: -1)),
                answerSentText: { body in
                    body == "カレー半分残しちゃった"
                        ? .replyCorrectingMeals(
                            "昨日 19:30 のカレーライスを半分に直しました。",
                            mealIds: [mealId], corrections, changes: dishes.map(Self.halved))
                        : nil
                })
        }

        nonisolated private static func halved(_ change: SyncChange) -> SyncChange {
            switch change {
            case .dish(let dish):
                .dish(
                    SyncedDish(
                        id: dish.id, mealId: dish.mealId, name: dish.name,
                        quantity: dish.quantity.map {
                            .init(value: $0.value / 2, unit: $0.unit, source: .corrected)
                        },
                        positionInMeal: dish.positionInMeal, version: dish.version + 1))
            case .ingredient(let ingredient):
                .ingredient(
                    SyncedIngredient(
                        id: ingredient.id, dishId: ingredient.dishId, name: ingredient.name,
                        quantity: ingredient.quantity / 2,
                        quantitySource: ingredient.quantitySource, unit: ingredient.unit,
                        edibleGramsPerUnit: ingredient.edibleGramsPerUnit,
                        positionInDish: ingredient.positionInDish,
                        nutrientSource: ingredient.nutrientSource,
                        nutrients: ingredient.nutrients))
            // swiftlint:disable:next no_default_in_switch - 料理と材料のほかの変更は、量を持たない
            default: change
            }
        }

        private static let personalNotesAtTotalLength: [SyncChange] = {
            func long(_ sentenceCount: Int) -> String {
                String(repeating: "夜は軽め。", count: sentenceCount)
            }
            let bodies = ["えびは食べられない。", long(98)] + Array(repeating: long(100), count: 9)
            return bodies.enumerated().map { index, body in
                .personalNote(
                    .init(
                        id: UUID(), body: body,
                        addedAt: Date(timeIntervalSince1970: Double(1_792_368_000 + index))))
            }
        }()

        nonisolated private static let personalNoteTalks:
            [String: (reply: String, finding: FakeSyncServer.PersonalNoteFinding)] = [
                "えびは食べられないけど夜なに食べよう": (
                    "鮭の塩焼きと、野菜の多いみそ汁はどうでしょう。", .adds("えびは食べられない")
                ),
                "えびを食べられるようになったよ": (
                    "よかったですね。えびは脂質が少なく、たんぱく質をとりやすい食材です。", .removes("えびは食べられない")
                ),
                "痛風と言われた": (
                    "ビールとレバーは控えめにして、水を多めにとりましょう。", .asks("痛風がある")
                ),
                "パクチーが苦手です": (
                    "分かりました。パクチーを使わない料理を提案しますね。", .adds("パクチーは苦手")
                ),
                "カフェラテは無調整豆乳で作ってるよ": (
                    "いいですね。無調整豆乳は、たんぱく質もとれます。", .adds("カフェラテは無調整豆乳で作る")
                ),
                "夕飯はコンビニが多いんだけど何がいい？": (
                    "焼き魚とおにぎりに、サラダを足すのはどうでしょう。", .adds("夕飯はコンビニで買うことが多い")
                ),
            ]

        nonisolated private static func reestimate(dishId: UUID, name: String)
            -> FakeSyncServer.DishEstimate?
        {
            switch name {
            case "カツ丼":
                FakeSyncServer.DishEstimate(
                    quantity: .init(value: 1, unit: "杯", source: .estimated),
                    ingredients: [
                        ingredient(
                            dishId: dishId, name: "豚ロース", grams: 100, position: 0,
                            foodNumber: "11123",
                            nutrients: [
                                "energy_kcal": 248, "protein_g": 19.3, "fat_g": 19.2,
                                "carbohydrate_g": 0.2,
                            ]),
                        ingredient(
                            dishId: dishId, name: "ご飯", grams: 200, position: 1,
                            foodNumber: "01088",
                            nutrients: [
                                "energy_kcal": 156, "protein_g": 2.5, "fat_g": 0.3,
                                "carbohydrate_g": 37.1,
                            ]),
                    ])
            case "味噌汁":
                FakeSyncServer.DishEstimate(
                    quantity: .init(value: 1, unit: "杯", source: .estimated),
                    ingredients: [
                        ingredient(
                            dishId: dishId, name: "米みそ", grams: 18, position: 0,
                            foodNumber: "17045",
                            nutrients: [
                                "energy_kcal": 182, "protein_g": 12.5, "fat_g": 6.0,
                                "carbohydrate_g": 21.9,
                            ])
                    ])
            // swiftlint:disable:next no_default_in_switch - UI テストの場面は、決めた料理のほかを推定し直さない
            default:
                nil
            }
        }

        nonisolated private static func ingredient(
            dishId: UUID, name: String, grams: Double, position: Int, foodNumber: String,
            nutrients: [String: Double]
        ) -> SyncedIngredient {
            SyncedIngredient(
                id: UUID(), dishId: dishId, name: name, quantity: grams,
                quantitySource: .estimated, unit: "g", edibleGramsPerUnit: 1,
                positionInDish: position, nutrientSource: .foodComposition(foodNumber: foodNumber),
                nutrients: nutrients)
        }

        private var missingLunchQuestion: SyncChange {
            .missingMealQuestion(
                SyncedMissingMealQuestion(
                    id: Self.fixedId("67676767-6767-4767-8767-676767676767"), slot: .lunch,
                    askedOn: TimelineDayText.startedOn(for: clock.today().startOfWeek),
                    missingDayCount: 8, answer: nil))
        }

        private func weeklyReview(
            _ progress: WeeklyReviewProgress, missingMealQuestion: SyncChange?,
            mealDayCount: Int = 0
        ) -> FakeSyncServer.Scenario {
            let achieved =
                switch progress {
                case .reviewed: false
                case .achieved: true
                }
            let today = clock.today()
            let monday = today.startOfWeek
            let goalStart = monday.advanced(by: -7)
            let deadline = goalStart.advanced(by: 90)
            let startOffset = today.distance(to: goalStart)
            let goalId = Self.fixedId("61616161-6161-4161-8161-616161616161")
            let firstEstimateId = Self.fixedId("62626262-6262-4262-8262-626262626261")
            let reviewedEstimateId = Self.fixedId("62626262-6262-4262-8262-626262626262")
            let firstGuideId = Self.fixedId("63636363-6363-4363-8363-636363636361")
            let reviewedGuideId = Self.fixedId("63636363-6363-4363-8363-636363636362")
            let reviewedAt = date(dayOffset: 0, hour: 0, minute: 5)
            let day = { (day: CalendarDay) in TimelineDayText.startedOn(for: day) }
            let goal = SyncedGoal(
                id: goalId, startedOn: day(goalStart), startingWeightTrendKilograms: 72.4,
                targetWeightKilograms: 70.1,
                decidedAt: date(dayOffset: startOffset, hour: 8, minute: 2),
                timeZone: clock.timeZone(),
                direction: .lose(
                    .init(deadlineOn: day(deadline), pacePlan: .standard)),
                achievement: achieved
                    ? .init(
                        achievedOn: day(today.advanced(by: -1)),
                        judgedAt: date(dayOffset: -1, hour: 21, minute: 0),
                        timeZone: clock.timeZone())
                    : nil,
                deadlineConfirmation: nil, closure: nil)
            let ease = GoalEaseOptions(
                startedOn: day(today),
                currentGoal: .init(
                    direction: .lose, targetWeightKilograms: goal.targetWeightKilograms,
                    deadlineOn: day(deadline), dailyGuide: Self.dailyGuide(1850)),
                rests: [7, 14].map {
                    .init(
                        days: $0, resumesOn: day(today.advanced(by: $0)),
                        deadlineOn: day(deadline.advanced(by: $0)),
                        dailyGuide: Self.dailyGuide(2140))
                },
                slowerPace: .init(
                    targetWeightKilograms: goal.targetWeightKilograms,
                    deadlineOn: day(
                        deadline.advanced(by: today.distance(to: deadline) + 1)),
                    dailyGuide: Self.dailyGuide(2000)))
            let weights = [0, 2, 4, 6, 7].enumerated().map { index, offset in
                weight(
                    Self.fixedId(String(format: "64646464-6464-4464-8464-%012d", index)),
                    72.3 - Double(offset) * 0.1, dayOffset: startOffset + offset, hour: 7,
                    minute: 0, imported: nil)
            }
            let meals = (0..<mealDayCount).flatMap { offset -> [SyncChange] in
                let mealId = UUID()
                let eatenAt = date(dayOffset: startOffset + offset, hour: 12, minute: 30)
                return [
                    .meal(
                        SyncedMeal(
                            id: mealId, eatenAt: eatenAt,
                            eatenUtcOffsetSeconds: clock.timeZone().secondsFromGMT(for: eatenAt),
                            sentAt: eatenAt, sentTimeZone: clock.timeZone(),
                            entryMethod: .usualDish, photoIds: [])),
                    .mealEstimationStatus(.init(mealId: mealId, status: .estimated)),
                ] + Self.oyakodon(mealId: mealId)
            }
            return .init(
                records: [
                    .goal(goal),
                    .expenditureEstimate(
                        SyncedExpenditureEstimate(
                            id: firstEstimateId, effectiveOn: day(goalStart),
                            expenditureKilocalories: 2190, estimatedAt: goal.decidedAt,
                            initialSource: .backCalculated)),
                    .dailyGuide(
                        SyncedDailyGuide(
                            id: firstGuideId, goalId: goalId,
                            expenditureEstimateId: firstEstimateId, effectiveOn: day(goalStart),
                            energyKilocalories: 1880, proteinGrams: 115, fatGrams: 52,
                            carbohydrateGrams: 220, limitHits: [])),
                    .expenditureEstimate(
                        SyncedExpenditureEstimate(
                            id: reviewedEstimateId, effectiveOn: day(monday),
                            expenditureKilocalories: 2140, estimatedAt: reviewedAt,
                            initialSource: nil)),
                    .dailyGuide(
                        SyncedDailyGuide(
                            id: reviewedGuideId, goalId: goalId,
                            expenditureEstimateId: reviewedEstimateId, effectiveOn: day(monday),
                            energyKilocalories: 1850, proteinGrams: 115, fatGrams: 50,
                            carbohydrateGrams: 215, limitHits: [])),
                    .weeklyReview(
                        SyncedWeeklyReview(
                            id: Self.fixedId("65656565-6565-4565-8565-656565656565"),
                            effectiveOn: day(monday), reviewedAt: reviewedAt,
                            timeZone: clock.timeZone(),
                            outcome: .reviewed(
                                expenditureEstimateId: reviewedEstimateId,
                                dailyGuideId: reviewedGuideId, mainReason: .expenditureChange))),
                    .weightTrend(
                        SyncedWeightTrend(
                            days: (0...(-startOffset)).map {
                                .init(
                                    calendarDay: day(goalStart.advanced(by: $0)),
                                    trendKilograms: achieved
                                        ? 72.4 - Double($0) * 0.2 : 72.4 - Double($0) * 0.05)
                            })),
                ] + weights + meals + [missingMealQuestion].compactMap(\.self),
                startedOn: day(goalStart),
                goalSetup: goalSetupAnswers(
                    today: day(today), expenditureSource: .backCalculated,
                    ease: ease))
        }

        private enum WeeklyReviewProgress {
            case reviewed
            case achieved
        }

        private static func fixedId(_ text: String) -> UUID {
            guard let id = UUID(uuidString: text) else {
                preconditionFailure("UUID の形でない \(text)")
            }
            return id
        }
    }
#endif
