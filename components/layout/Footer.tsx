import '@/styles/components/footer.css';

const Footer = () => {
    return (
        <footer className="footer">

            {/* BRAND */}
            <div className="footer-brand">
                <h1 className="footer-logo">
                    <span className="logo-initial">T</span>
                    ANISHQ<span className="logo-last">.</span>

                </h1>
            </div>

            {/* LINKS: Useful Links & Information */}
            <div className="footer-links">
                <div className="footer-links-group">
                    <h3>Useful Links</h3>
                    <ul>
                        {[
                            "Delivery Information",
                            "International Shipping",
                            "Payment Options",
                            "Track your Order",
                            "Returns",
                            "Find a Store"
                        ].map(item => (
                            <li key={item}>
                                <a href="#">{item}</a>
                            </li>
                        ))}
                    </ul>
                </div>


            </div>

            {/* CONTACT */}
            <div className="footer-contact">
                <h3>Get In Touch</h3>
                <div className="footer-contact-row">
                    <div className="icon-circle">📞</div>
                    <div>
                        <span>Call Us</span>
                        <a href="tel:18002660123">1800-266-0123</a>
                    </div>
                </div>

                <div className="footer-contact-row">
                    <div className="icon-circle">💬</div>
                    <div>
                        <span>Chat With Us</span>
                        <a href="tel:+918147349242">+91 8147349242</a>
                    </div>
                </div>

                <div className="footer-contact-row social-icons">
                    <a href="#"><i className="fab fa-whatsapp"></i></a>
                    <a href="#"><i className="fab fa-instagram"></i></a>
                    <a href="#"><i className="fab fa-facebook-f"></i></a>
                    <a href="#"><i className="fab fa-twitter"></i></a>
                </div>
            </div>

            {/* APP DOWNLOAD */}
            <div className="footer-app">
                <h3>Download Our App</h3>
                <div className="footer-app-grid">
                    <a href="#">Play Store</a>
                    <a href="#">App Store</a>
                </div>
            </div>

            {/* FOOTER BOTTOM */}
            <div className="footer-bottom">
                <p>© 2024 Tanishq. All Rights Reserved.</p>
                <div className="footer-bottom-links">
                    <a href="#">Privacy Policy</a>
                    <span>•</span>
                    <a href="#">Terms of Use</a>
                </div>
            </div>

        </footer>
    );
};

export default Footer;
