// "use client";

// import { useCart, CartItem } from "@/context/CartContext";
// import styles from "@/styles/cart/CartItemCard.module.css";

// export default function CartItemCard(item: CartItem) {
//     const { updateQty, removeFromCart } = useCart();

//     const increaseQty = () => {
//         updateQty(item.id, item.qty + 1);
//     };

//     const decreaseQty = () => {
//         if (item.qty > 1) updateQty(item.id, item.qty - 1);
//     };

//     // Fallback image if none is provided
//     const imageSrc = item.image && item.image.trim() !== ""
//         ? item.image
//         : "/images/fallback.png"; // <-- make sure this exists in /public/images/

//     return (
//         <div className={styles.card}>
//             {/* Product Image */}
//             {imageSrc && (
//                 <img
//                     src={imageSrc}
//                     alt={item.name || "Product"}
//                     className={styles.image}
//                     loading="lazy"
//                 />
//             )}

//             {/* Content */}
//             <div className={styles.content}>
//                 <div>
//                     <h2 className={styles.title}>{item.name}</h2>
//                     {item.subtitle && (
//                         <p className={styles.subtitle}>{item.subtitle}</p>
//                     )}
//                     <p className={styles.price}>₹{item.price}</p>
//                 </div>

//                 {/* Footer */}
//                 <div className={styles.footer}>
//                     {/* Quantity Controls */}
//                     <div className={styles.qty}>
//                         <button onClick={decreaseQty} aria-label="Decrease quantity">
//                             −
//                         </button>
//                         <span>{item.qty}</span>
//                         <button onClick={increaseQty} aria-label="Increase quantity">
//                             +
//                         </button>
//                     </div>

//                     {/* Remove */}
//                     <button
//                         className={styles.remove}
//                         onClick={() => removeFromCart(item.id)}
//                         aria-label="Remove item"
//                     >
//                         🗑️
//                     </button>
//                 </div>
//             </div>
//         </div>
//     );
// }

"use client";

import { useState } from "react";
import { useCart, CartItem } from "@/context/CartContext";
import styles from "@/styles/cart/CartItemCard.module.css";

export default function CartItemCard(item: CartItem) {
  const [wishlisted, setWishlisted] = useState(false);
  const { updateQty, removeFromCart, updateGiftWrap } = useCart();



  const increaseQty = () => updateQty(item.id, item.qty + 1);
  const decreaseQty = () => item.qty > 1 && updateQty(item.id, item.qty - 1);

  const imageSrc =
    item.image && item.image.trim() !== ""
      ? item.image
      : "/images/fallback.png";

  return (
    <div className={styles.card}>
      {/* IMAGE */}
      <img
        src={imageSrc}
        alt={item.name}
        className={styles.image}
        loading="lazy"
      />

      {/* CONTENT */}
      <div className={styles.content}>
        <div>
          <h2 className={styles.title}>{item.name}</h2>

          {item.subtitle && (
            <p className={styles.subtitle}>{item.subtitle}</p>
          )}

          <p className={styles.price}>₹{item.price}</p>

          {/* URGENCY */}
          <p className={styles.urgency}>
            Hurry! Only <strong>4 left</strong>
          </p>
        </div>

        {/* FOOTER */}
        <div className={styles.footer}>
          {/* QTY */}
          <div className={styles.qty}>
            <button onClick={decreaseQty}>−</button>
            <span>{item.qty}</span>
            <button onClick={increaseQty}>+</button>
          </div>

          {/* ACTIONS */}
          <div className={styles.actions}>
            {/* <button
              className={`${styles.wishlist} ${
                wishlisted ? styles.active : ""
              }`}
              onClick={() => setWishlisted(!wishlisted)}
              aria-label="Wishlist"
            >
              ♥
            </button> */}

            <button
              className={styles.remove}
              onClick={() => removeFromCart(item.id)}
            >
              🗑️
            </button>
          </div>
        </div>

        {/* GIFT WRAP */}
        <label className={styles.gift}>
          <input
            type="checkbox"
            checked={item.giftWrap || false}
            onChange={() => updateGiftWrap(item.id, !item.giftWrap)}
          />
          Add gift wrap & message (+₹50)
        </label>
      </div>
    </div>
  );
}
