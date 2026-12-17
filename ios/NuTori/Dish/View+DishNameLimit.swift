import NuToriCore
import SwiftUI

extension View {
    func dishNameLimit(typed: String?, write: @escaping (String) -> Void) -> some View {
        onChange(of: typed) { _, typed in
            guard let typed else { return }
            let limited = Dish.nameFieldText(typed: typed)
            if limited != typed {
                write(limited)
            }
        }
    }
}
