public enum AgeInYears {
    public static func completed(since dateOfBirth: CalendarDay, on today: CalendarDay) -> Int {
        let hasHadBirthdayThisYear =
            (today.month, today.day) >= (dateOfBirth.month, dateOfBirth.day)
        return today.year - dateOfBirth.year - (hasHadBirthdayThisYear ? 0 : 1)
    }

    public static func approximate(bornInYear year: Int, on today: CalendarDay) -> Int {
        today.year - year
    }
}
