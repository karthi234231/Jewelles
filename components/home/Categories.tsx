"use client";

import Link from "next/link";
import "@/styles/categories.css";

const categories = [
    {
        name: "Festive",
        slug: "festive",
        img: "https://lh3.googleusercontent.com/aida-public/AB6AXuDxzwWKC77e_txDjoCD6GxKRNOjRFLijmDf3wNbxUdN4jH1jClaEQC_WZMlXf7fcTqe8C95MDCmDZSngcM-e3Ky6PPU29j-eKc0Z-heBauR1LkjpX2-Vm_PZVcRzP8XPRi9NZ5CT3SKbooAuo_0or59c4JhKt4mbtK7xVfwy41sbBliA0xqpNa76vhsfEFlAGLS5o-QhvqiuO8dXU63j0-SSNxMNNW3WJ7nxGajxbiIvci-6_AWk17Uc2hUrBNLK9aRdzrvp1J4bjs",
        spin: true,
    },
    {
        name: "Jhumkas",
        slug: "jhumkas",
        img: "https://lh3.googleusercontent.com/aida-public/AB6AXuCohUBTZsusFh-VHRO3Cgs59Cdi35xS-aRmyZNWGoZb0RCgKA6lBYl7TDyvwy3ATLcyQLs1qfI6ZxHUkSGnx5wR_XqngTRl85JjXRoSC6iWon1RhShqB8bcqxx0Y_CmxKQSKMLb-1ue_cLVbyHTR49kh3hgv0Mq_kvx8u2UqWGZK66pWTSrmAHrNwZ_6z6f3Ij_K5apE_6Pavns1IXPcOgN0FwV0QkhBQKQYELBXE5qDdqNjVL8uv4XiDOYLAVG73nNZGjJS0iyfgs",
        spin: false,
    },
    {
        name: "Gold Chains",
        slug: "gold-chains",
        img: "https://lh3.googleusercontent.com/aida-public/AB6AXuBFubWjhDJqT73Ketvmd1plrpxK4Wnxk1LiqSFzqAVYfw17x7hARP1_hc6T7R57lkoWLFoXReVNsPjCPIXkvYO4SOWbcbIsMfMR2_dpdScVZIbBsww8NvNxOndECub87ZZKWGvJgeULaxb3oDnd22cCn3utYoKQsmWQFPUr2zxgL1OW10yT2hX36ZC9_L_l2vSuOKaqewzkP6o89Gs1cbvxuFejx2uQ-Clr4fooQCEX02x3xP6kdU-rjefUWcNDVrKuqBlU1nZ5EF8",
        spin: false,
    },
    {
        name: "Silver Idols",
        slug: "silver-idols",
        img: "https://lh3.googleusercontent.com/aida-public/AB6AXuD0zK947tc0pI-gvNbREsoY6VQMhF7PaAnX7VUEdB1_O2Lr5zr8ZUeqcQImol9uRN9in7b5561czUpG8mia1L0VwGyTFItLEfMHLdHRI48fWYdETs1WtpBgdfEZ8NZn6NQt3euE6QUif5rnY-PIi3ybOgxkRLI39gweO9wQfJuprASHucGMN9XwsJxUaQDHcAeBkcG1G64QjNNT_fe0bXxNFyAD2i8_xi84S30WpqgAd8Ac5HluS4x0lOzghWInIne92F7XqAjxgUY",
        spin: false,
    },

];

export default function Categories() {
    return (
        <section className="categories">
            <div className="grid">
                {categories.map((item) => (
                    <Link
                        key={item.slug}
                        href={`/categories/${item.slug}`}
                        className="category"
                    >
                        <div className={`circle ${item.spin ? "spin" : ""}`}>
                            <img src={item.img} alt={item.name} />
                        </div>
                        <span style={{
                            display: "inline-block",
                            marginTop: "auto",
                            fontSize: "13px",
                            marginLeft: "-15px",
                            fontWeight: 500,
                            letterSpacing: "0.4px",
                            color: "#2b2b2b",
                        }}
                            className="link-text" >
                            {item.name}

                        </span>
                    </Link>
                ))}
            </div>
        </section>
    );
}
