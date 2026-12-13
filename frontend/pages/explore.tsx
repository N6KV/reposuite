import React, { useState } from "react"
import type { NextPage } from "next"
import RepoInputer from "../components/RepoInputer"
import StarChartViewer from "../components/StarChartViewer"
import { SiteLayout } from "../components/site/Layout"

/** The original interactive Star History chart, kept as the RepoSuite Star Explorer. */
const Explore: NextPage = () => {
    const [isChartVisible, setChartVisibility] = useState(false)
    return (
        <SiteLayout title="Star History Explorer" description="Compare the GitHub star history of multiple repositories.">
            <div className="legacy-light rs-card w-full flex flex-col justify-start pb-10 mt-8 px-2">
                <RepoInputer isChartVisible={isChartVisible} setChartVisibility={setChartVisibility} />
                {isChartVisible && <StarChartViewer />}
            </div>
        </SiteLayout>
    )
}

export default Explore
