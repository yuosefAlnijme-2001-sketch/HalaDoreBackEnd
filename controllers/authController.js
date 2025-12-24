const User = require("../models/User");
const jwt = require("jsonwebtoken");

exports.login = async (req, res) => {
  try {
    const { userType, branchName } = req.body;

    if (!userType) {
      return res.status(400).json({ message: "يرجى اختيار نوع المستخدم" });
    }

    let user = await User.findOne({
      userType,
      branchName: userType === "branch" ? branchName : null,
    });

    if (!user) {
      user = await User.create({
        userType,
        branchName: userType === "branch" ? branchName : null,
      });
    }

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
      expiresIn: "1d",
    });

    res.json({
      token,
      user: {
        id: user._id,
        userType: user.userType,
        branchName: user.branchName,
        username:
          user.userType === "main"
            ? "مدير النظام"
            : `مدير ${user.branchName}`,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
